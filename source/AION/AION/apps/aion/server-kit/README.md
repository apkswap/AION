# AION server kit

Run any tool on your own server and connect it to AION as a plugin.

1. Put your tool's command in `CAPABILITIES` (capability -> shell command). The command gets the task JSON
   (task, capability, project context, attached skills, idempotency key) on stdin and prints its result.
2. `cp .env.example .env`, fill keys, then `docker compose up -d`.
3. In Cloudflare Zero Trust create a tunnel, route e.g. `graphify.yourdomain.com` -> `http://graphify:8787`.
4. In AION: add the key to the app's Secrets as `ZITE_GRAPHIFY_KEY`, then Plugins -> Connect plugin
   (Base URL = tunnel address, Secret name = ZITE_GRAPHIFY_KEY) -> Test.

Protocol: GET /health -> 200 · GET /manifest -> {name, description, capabilities[]} ·
POST /run -> {status: "success"|"failed", output}. Repeated idempotency keys must not repeat side effects.
