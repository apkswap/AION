# AION

AION is the CEO-facing AI operations console. Its original source is a React/Vite application with a Zite-backed API and database.

## Implemented in this source

- MASTER AI discovery interview with adaptive model-driven questions, a decision log (Confirmed / Proposed / Assumed / Open), and versioned Project Brief, HANDOFF.md and Task Plan documents.
- CEO/reviewer roles, version-specific document approval, project/task tracking and reviewer comments.
- Model registry for OpenAI-compatible endpoints. Local models are eligible by default; cloud models receive project data only when the CEO explicitly opts in. Paid model sources are blocked unless the owner explicitly sets `AION_ALLOW_PAID_MODELS=true` in the server environment.
- Plugin gateway with capability routing, priority fallback, sensitive-data allowlisting, per-dispatch idempotency keys and stored execution evidence.
- Execution Gateway with a graph, node inspector, event timeline, retry and Markdown report export.
- Specialist managers for Executive, Product, Engineering, Research, Security, Operations and Quality teams. A CEO can run a manager analysis on a task; it uses the dedicated Execution model role, checks task dependencies, returns a structured evidence/risk/next-step report and records the run. It may propose actions only from plugins approved for sensitive data; each dispatch requires a separate CEO click. Manager analysis does not claim to execute tools or mark tasks complete.
- GitHub skill import, now restricted to HTTPS raw GitHub files; imported skills are disabled and cannot receive sensitive data until reviewed.

## Security baseline added to the original source

- CEO privileges are no longer granted to the first person who signs in. The server must keep `AION_BOOTSTRAP_OWNER_EMAIL` set to the exact owner email; this owner is authoritative and legacy first-login CEO records are demoted.
- Sensitive plugin execution remains CEO-only and only uses plugins explicitly marked as allowed for sensitive data.
- Execution history and request/response evidence are CEO-only.
- Specialist manager analyses are treated as sensitive and use local models or cloud models explicitly approved for project data.
- Plugin URLs require HTTPS; HTTP is accepted only for loopback services.
- Missing configured plugin secrets fail closed.
- Plugin responses are time- and size-bounded; each dispatch receives a fresh idempotency key.
- The server-kit adapter requires a 32-character key, executes fixed argv with `shell: false`, and applies request/output/time/concurrency/cache limits.
- Docker publishes the adapter on host loopback only.

## Current platform boundary

The source still depends on `zitejs/api`, `zitejs/db` and Zite-managed authentication/storage. It is not yet a standalone/offline Windows desktop application. The local-first Tauri/SQLite migration, specialist-agent handoffs, PC/VPS workers and voice pipeline are separate unfinished phases; they must be built against this source rather than replacing it with an unrelated demo.

## Setup requirements

1. Configure the Zite server environment variable `AION_BOOTSTRAP_OWNER_EMAIL` before first login.
2. Configure at least one model source. Prefer a local Ollama or LM Studio endpoint. A cloud model is eligible only with an explicit project-data opt-in.
3. For each HTTP plugin, configure its server-side secret and use HTTPS (or loopback HTTP for local development).
4. For a self-hosted adapter, use `apps/aion/server-kit/README.md` and generate a unique `AION_KEY` of at least 32 characters.

The standalone adapter regression suite runs with `npm run test:adapter`.
