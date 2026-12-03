import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const adapter = fileURLToPath(new URL('./adapter.mjs', import.meta.url));
const key = 'aion-test-key-which-is-longer-than-thirty-two-characters';

async function freePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

async function startAdapter(t, capabilities, options = {}) {
  const port = await freePort();
  const child = spawn(process.execPath, [adapter], {
    env: {
      ...process.env,
      AION_KEY: options.key ?? key,
      PORT: String(port),
      HOST: '127.0.0.1',
      CAPABILITIES: JSON.stringify(capabilities),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', (value) => { stdout += value; });
  child.stderr.setEncoding('utf8').on('data', (value) => { stderr += value; });
  t.after(() => { if (child.exitCode === null) child.kill(); });
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`Adapter exited early: ${stdout} ${stderr}`);
    try {
      const response = await fetch(base + '/health');
      if (response.ok) return { child, base };
    } catch { /* wait for listener */ }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  child.kill();
  throw new Error(`Adapter did not start: ${stdout} ${stderr}`);
}

const echoScript = `let data='';process.stdin.on('data',c=>data+=c);process.stdin.on('end',()=>{const v=JSON.parse(data);process.stdout.write(JSON.stringify({task:v.task,nonce:Math.random()}));});`;

test('adapter requires a strong key and rejects shell command configuration', async () => {
  const missing = spawn(process.execPath, [adapter], {
    env: { ...process.env, AION_KEY: '', CAPABILITIES: '{}' },
    stdio: 'ignore',
  });
  const [missingCode] = await once(missing, 'exit');
  assert.notEqual(missingCode, 0);

  const shell = spawn(process.execPath, [adapter], {
    env: { ...process.env, AION_KEY: key, CAPABILITIES: JSON.stringify({ unsafe: 'sh -c whoami' }) },
    stdio: 'ignore',
  });
  const [shellCode] = await once(shell, 'exit');
  assert.notEqual(shellCode, 0);
});

test('adapter authenticates manifest and runs fixed argv with bounded idempotency', async (t) => {
  const { base } = await startAdapter(t, {
    echo: { command: process.execPath, args: ['-e', echoScript], timeoutMs: 10000 },
  });
  assert.equal((await fetch(base + '/health')).status, 200);
  assert.equal((await fetch(base + '/manifest')).status, 401);
  const manifest = await fetch(base + '/manifest', { headers: { authorization: `Bearer ${key}` } });
  assert.equal(manifest.status, 200);
  assert.deepEqual((await manifest.json()).capabilities, ['echo']);

  const send = (task, idempotencyKey, contentType = 'application/json') => fetch(base + '/run', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${key}`,
      'content-type': contentType,
      'idempotency-key': idempotencyKey,
    },
    body: JSON.stringify({ capability: 'echo', task }),
  });
  assert.equal((await send('first', 'idempotency-key-001', 'text/plain')).status, 415);
  const first = await send('first', 'idempotency-key-001');
  assert.equal(first.status, 200);
  const firstBody = await first.json();
  assert.equal(firstBody.status, 'success');
  assert.equal(JSON.parse(firstBody.output).task, 'first');

  const cached = await send('second', 'idempotency-key-001');
  assert.deepEqual(await cached.json(), firstBody);

  const second = await send('second', 'idempotency-key-002');
  assert.equal(JSON.parse((await second.json()).output).task, 'second');
});

test('adapter rejects oversized requests and bounds process runtime and output', async (t) => {
  const { base } = await startAdapter(t, {
    echo: { command: process.execPath, args: ['-e', echoScript], timeoutMs: 10000 },
    slow: { command: process.execPath, args: ['-e', 'setTimeout(()=>process.stdout.write("late"),5000)'], timeoutMs: 1000 },
    loud: { command: process.execPath, args: ['-e', 'process.stdout.write("x".repeat(1100000))'], timeoutMs: 10000 },
  });
  const headers = { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'idempotency-key': 'idempotency-key-003' };
  const large = await fetch(base + '/run', {
    method: 'POST', headers,
    body: JSON.stringify({ capability: 'echo', task: 'x'.repeat(270000) }),
  });
  assert.equal(large.status, 413);

  const slow = await fetch(base + '/run', {
    method: 'POST', headers: { ...headers, 'idempotency-key': 'idempotency-key-004' },
    body: JSON.stringify({ capability: 'slow' }),
  });
  assert.equal(slow.status, 500);
  assert.match((await slow.json()).error, /timed out/i);

  const loud = await fetch(base + '/run', {
    method: 'POST', headers: { ...headers, 'idempotency-key': 'idempotency-key-005' },
    body: JSON.stringify({ capability: 'loud' }),
  });
  assert.equal(loud.status, 500);
  assert.match((await loud.json()).error, /exceeded/i);
});
