# AION server kit

Run a tool on your own server and connect it to AION as an authenticated plugin.

## 1. Configure a fixed executable and argument list

The adapter does **not** accept shell command strings. Configure each capability as a JSON object with a fixed executable and argv list:

```json
{
  "knowledge-graph": {
    "command": "graphify",
    "args": [".", "--json"],
    "cwd": "/repo",
    "timeoutMs": 90000
  }
}
```

The adapter sends the task JSON on stdin. The task cannot supply or override the executable, arguments, working directory or environment.

## 2. Configure secrets and start the services

- Generate a unique random `GRAPHIFY_KEY` with at least 32 characters.
- Set `CLOUDFLARE_TUNNEL_TOKEN` only if you are using the Cloudflare tunnel sidecar.
- Run `docker compose up -d --build`.

The Docker host port is bound to `127.0.0.1`; it is not published on every network interface. The tunnel container reaches the adapter over the private Compose network. Do not expose port 8787 directly to the public internet.

## 3. Connect AION

In AION's server-side Secrets, store the same key as `ZITE_GRAPHIFY_KEY`. In Plugins, add an HTTP Service with the tunnel URL and secret name `ZITE_GRAPHIFY_KEY`, then test the connection.

## Adapter protocol and limits

- `GET /health` — public liveness check only.
- `GET /manifest` — bearer-authenticated capability manifest.
- `POST /run` — bearer-authenticated JSON task with a required idempotency key.
- Empty or short keys are rejected at startup; request size is limited to 256 KiB.
- At most four processes run concurrently; each is limited to 120 seconds.
- Stdout is capped at 1 MiB, stderr at 32 KiB, and successful idempotency results are cached for one hour (maximum 500 entries).
- Child processes use argv execution with `shell: false`, a restricted environment and no caller-controlled command interpolation.
