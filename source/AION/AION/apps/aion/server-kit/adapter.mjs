// AION plugin adapter — wraps ANY tool (CLI, script, local API) in the AION plugin protocol.
// Endpoints: GET /health, GET /manifest, POST /run   (Node 18+, no dependencies)
// Config via env:
//   AION_KEY        shared secret; AION sends "Authorization: Bearer <key>"
//   PLUGIN_NAME     display name
//   PLUGIN_DESC     description
//   CAPABILITIES    JSON map capability -> shell command, e.g.
//                   {"knowledge-graph":"graphify /repo --json","coding":"opencode run --stdin"}
//   The command receives the full request JSON on stdin; whatever it prints to stdout is the output.
import http from 'node:http';
import { spawn } from 'node:child_process';

const KEY = process.env.AION_KEY || '';
const CAPS = JSON.parse(process.env.CAPABILITIES || '{}');
const done = new Map(); // idempotency cache: repeated keys return the earlier result instead of re-running

const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
const run = (cmd, input) => new Promise((resolve) => {
  const p = spawn('sh', ['-c', cmd]);
  let out = '', err = '';
  p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (err += d));
  p.on('close', (code) => resolve(code === 0 ? { status: 'success', output: out } : { status: 'failed', output: out, error: err || `exit ${code}` }));
  p.stdin.end(JSON.stringify(input));
});

http.createServer(async (req, res) => {
  if (KEY && req.headers.authorization !== `Bearer ${KEY}`) return send(res, 401, { error: 'unauthorized' });
  if (req.method === 'GET' && req.url === '/health') return send(res, 200, { ok: true });
  if (req.method === 'GET' && req.url === '/manifest') return send(res, 200, { name: process.env.PLUGIN_NAME || 'AION plugin', description: process.env.PLUGIN_DESC || '', capabilities: Object.keys(CAPS) });
  if (req.method === 'POST' && req.url === '/run') {
    let body = ''; for await (const c of req) body += c;
    const input = JSON.parse(body || '{}');
    const cmd = CAPS[input.capability];
    if (!cmd) return send(res, 400, { status: 'failed', error: `capability ${input.capability} not supported` });
    const key = req.headers['idempotency-key'];
    if (key && done.has(key)) return send(res, 200, done.get(key));
    const result = await run(cmd, input);
    if (key && result.status === 'success') done.set(key, result);
    return send(res, result.status === 'success' ? 200 : 500, result);
  }
  send(res, 404, { error: 'not found' });
}).listen(process.env.PORT || 8787, () => console.log('AION adapter listening'));
