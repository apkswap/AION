# AION

AION is a private AI operations console built from a React/Vite frontend and a local Node.js API.

## Included capabilities

- MASTER AI discovery interview with an adaptive question flow and a decision log (Confirmed / Proposed / Assumed / Open).
- Versioned Project Brief, HANDOFF.md and Task Plan documents.
- Local CEO and Reviewer accounts, version-specific approval and reviewer comments.
- Model registry for OpenAI-compatible endpoints. Local models are eligible by default; cloud models receive project data only when explicitly allowed. Paid model sources are blocked unless AION_ALLOW_PAID_MODELS=true is set in the local service environment.
- Plugin gateway with capability routing, priority fallback, sensitive-data allowlisting, per-dispatch idempotency keys and stored execution evidence.
- Execution Gateway with a graph, node inspector, event timeline, retry and Markdown report export.
- Specialist managers for Executive, Product, Engineering, Research, Security, Operations and Quality teams. Their reports distinguish supplied evidence from recommendations; they do not claim to execute tools or mark tasks complete.
- GitHub skill import, restricted to HTTPS raw GitHub files. Imported skills start disabled and cannot receive sensitive data until reviewed.

## Standalone runtime

The Windows app bundles the AION frontend, API server and a Node.js runtime. The API server listens only on loopback, and SQLite keeps projects, messages, decisions, documents, comments, tasks, members, models, plugins and run history on the user's computer.

The first local account becomes CEO. The CEO can add invited Reviewer accounts from Team & Access. Passwords are salted and hashed with scrypt; sessions use random tokens in HttpOnly, SameSite cookies, with token hashes persisted in SQLite.

## Security baseline

- CEO-only operations are enforced in API handlers, not only hidden in the UI.
- Only the local CEO can create, edit or remove members; the CEO owner cannot be removed or replaced from the member screen.
- Sensitive plugin execution remains CEO-only and only uses plugins explicitly marked as allowed for sensitive data.
- Execution history and request/response evidence are CEO-only.
- Specialist manager analyses are treated as sensitive and use local models or cloud models explicitly approved for project data.
- Remote plugin URLs require HTTPS; HTTP is accepted only for loopback services.
- Missing configured plugin secrets fail closed.
- Plugin responses are time- and size-bounded; each dispatch receives a fresh idempotency key.
- The server-kit adapter requires a 32-character key, executes fixed argv with shell: false, and applies request/output/time/concurrency/cache limits.

## Data and runtime paths

- SQLite data: the desktop app's OS-specific application data directory (AION_DATA_DIR).
- Local service: loopback only; the Rust host chooses an unused port at launch.
- Server diagnostics: aion-server.log beside the local database.
- Node.js and the frontend are bundled with the Windows installer.

The standalone adapter regression suite runs with npm run test:adapter.
