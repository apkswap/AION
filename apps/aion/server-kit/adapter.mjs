// AION plugin adapter. Executes administrator-configured argv without a shell.
// Endpoints: GET /health, GET /manifest, POST /run (Node 18+, no dependencies).
// CAPABILITIES is a JSON object: capability -> { command, args, cwd?, timeoutMs? }.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { timingSafeEqual } from 'node:crypto';

const KEY = process.env.AION_KEY?.trim() ?? '';
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
const MAX_REQUEST_BYTES = 256 * 1024;
const MAX_OUTPUT_BYTES = 1024 * 1024;
const MAX_ERROR_BYTES = 32 * 1024;
const MAX_RUNTIME_MS = 120_000;
const MAX_CONCURRENT = 4;
const MAX_CACHE_ENTRIES = 500;
const CACHE_TTL_MS = 60 * 60 * 1000;

if (KEY.length < 32) throw new Error('AION_KEY must be configured with at least 32 characters.');
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw new Error('PORT must be a valid TCP port.');

function parseCapabilities() {
  let parsed;
  try { parsed = JSON.parse(process.env.CAPABILITIES || '{}'); }
  catch { throw new Error('CAPABILITIES must be valid JSON.'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('CAPABILITIES must be a JSON object.');
  const result = Object.create(null);
  for (const [name, value] of Object.entries(parsed)) {
    if (!/^[a-z0-9][a-z0-9._-]{0,79}$/i.test(name)) throw new Error(`Invalid capability name: ${name}`);
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new Error(`Capability ${name} must define command and args; shell command strings are not accepted.`);
    }
    const command = typeof value.command === 'string' ? value.command.trim() : '';
    const args = value.args === undefined ? [] : value.args;
    if (!command || !Array.isArray(args) || args.some((arg) => typeof arg !== 'string')) {
      throw new Error(`Capability ${name} has an invalid command or args array.`);
    }
    const executable = command.split(/[\\/]/).pop().toLowerCase();
    if (['sh', 'bash', 'zsh', 'fish', 'cmd', 'cmd.exe', 'powershell', 'pwsh', 'pwsh.exe'].includes(executable) ||
        args.some((arg) => ['-c', '/c', '-command', '-encodedcommand'].includes(arg.toLowerCase()))) {
      throw new Error(`Capability ${name} cannot launch a shell interpreter.`);
    }
    const timeoutMs = Math.min(MAX_RUNTIME_MS, Math.max(1000, Number(value.timeoutMs) || 60_000));
    result[name] = { command, args, cwd: typeof value.cwd === 'string' ? value.cwd : undefined, timeoutMs };
  }
  return result;
}

const CAPS = parseCapabilities();
const completed = new Map();
let active = 0;

const send = (res, code, body) => {
  if (res.headersSent) return;
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
};

function authorized(req) {
  const received = Buffer.from(req.headers.authorization ?? '');
  const expected = Buffer.from(`Bearer ${KEY}`);
  return received.length === expected.length && timingSafeEqual(received, expected);
}

async function readJson(req) {
  const declared = Number(req.headers['content-length'] ?? 0);
  if (declared > MAX_REQUEST_BYTES) throw Object.assign(new Error('Request body is too large.'), { statusCode: 413 });
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_REQUEST_BYTES) {
      req.destroy();
      throw Object.assign(new Error('Request body is too large.'), { statusCode: 413 });
    }
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch { throw Object.assign(new Error('Request body must be valid JSON.'), { statusCode: 400 }); }
}

function trimCache() {
  const now = Date.now();
  for (const [key, entry] of completed) if (entry.expiresAt <= now) completed.delete(key);
  while (completed.size >= MAX_CACHE_ENTRIES) completed.delete(completed.keys().next().value);
}

function run(spec, input) {
  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let stdoutBytes = 0;
    let stderrBytes = 0;
    let failure = '';
    let settled = false;
    const safeEnv = {};
    for (const name of ['PATH', 'HOME', 'USERPROFILE', 'SYSTEMROOT', 'TEMP', 'TMP', 'LANG', 'LC_ALL']) {
      if (process.env[name]) safeEnv[name] = process.env[name];
    }

    const child = spawn(spec.command, spec.args, {
      cwd: spec.cwd,
      env: safeEnv,
      shell: false,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(result);
    };
    const timer = setTimeout(() => {
      failure = `Process timed out after ${spec.timeoutMs} ms.`;
      child.kill('SIGKILL');
    }, spec.timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdoutBytes += chunk.length;
      if (stdoutBytes > MAX_OUTPUT_BYTES) {
        failure = `Process output exceeded ${MAX_OUTPUT_BYTES} bytes.`;
        child.kill('SIGKILL');
      } else stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      if (stderrBytes < MAX_ERROR_BYTES) {
        const keep = chunk.subarray(0, MAX_ERROR_BYTES - stderrBytes);
        stderr += keep.toString('utf8');
        stderrBytes += keep.length;
      }
    });
    child.on('error', (error) => finish({ status: 'failed', output: stdout, error: failure || error.message }));
    child.on('close', (code) => finish(code === 0 && !failure
      ? { status: 'success', output: stdout }
      : { status: 'failed', output: stdout, error: failure || stderr || `exit ${code}` }));
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify(input));
  });
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true });
    if (!authorized(req)) return send(res, 401, { error: 'unauthorized' });
    if (req.method === 'GET' && req.url === '/manifest') {
      return send(res, 200, {
        name: process.env.PLUGIN_NAME || 'AION plugin',
        description: process.env.PLUGIN_DESC || '',
        capabilities: Object.keys(CAPS),
      });
    }
    if (req.method !== 'POST' || req.url !== '/run') return send(res, 404, { error: 'not found' });
    if ((req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase() !== 'application/json') {
      return send(res, 415, { error: 'content-type must be application/json' });
    }

    const input = await readJson(req);
    if (!input || typeof input !== 'object' || Array.isArray(input) || typeof input.capability !== 'string') {
      return send(res, 400, { error: 'A capability is required.' });
    }
    const spec = CAPS[input.capability];
    if (!spec) return send(res, 400, { status: 'failed', error: `capability ${input.capability} not supported` });
    const key = req.headers['idempotency-key'];
    if (typeof key !== 'string' || key.length < 8 || key.length > 128) {
      return send(res, 400, { error: 'A valid idempotency-key header is required.' });
    }

    trimCache();
    const cached = completed.get(key);
    if (cached) return send(res, 200, cached.result);
    if (active >= MAX_CONCURRENT) return send(res, 429, { status: 'failed', error: 'Plugin is at its concurrency limit.' });

    active++;
    try {
      const result = await run(spec, input);
      if (result.status === 'success') {
        trimCache();
        completed.set(key, { result, expiresAt: Date.now() + CACHE_TTL_MS });
      }
      return send(res, result.status === 'success' ? 200 : 500, result);
    } finally {
      active--;
    }
  } catch (error) {
    return send(res, error.statusCode ?? 500, { status: 'failed', error: error.message || 'Internal plugin error.' });
  }
});

server.requestTimeout = 30_000;
server.headersTimeout = 10_000;
server.listen(PORT, HOST, () => console.log(`AION plugin adapter listening on ${HOST}:${PORT}`));
