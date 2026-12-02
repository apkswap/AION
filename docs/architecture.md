# Architecture and compatibility

## ADR 1 — Local planning slice

React sends typed requests over Tauri IPC. Rust invokes a Node worker via stdio and streams JSON events through a Tauri channel. LangGraph captures the objective, authorizes a model, dispatches an OpenCode session and verifies the returned tool evidence. The SDK creates the session and subscribes to OpenCode events. The planner first reads the constraint file and then receives the user objective in a second turn in that session. An authenticated HTTP gateway mediates inference. Ollama runs the selected model with no cloud route in this slice.

## ADR 2 — Policy and runtime boundaries

The gateway denies unknown models and endpoints before forwarding. OpenCode has only a custom local provider, including for auxiliary model calls, and denies all tools apart from scoped reading. An invocation is capped at eight upstream requests and up to 768 generated tokens per request. Sensitive operations, shell, browser and workspace mutation have no execution surface in this slice.

## ECC inventory

The supplied ZIP SHA-256 is recorded in `integrations/ecc/catalog.json`. The top-level and OpenCode READMEs describe installation separately. The source configuration defines 26 agents and 26 commands. The archive has 35 command files, 25 agent prompt files, one consolidated instruction file, 293 skill entrypoints, nine OpenCode tool files and hook implementation under `.opencode/plugins`.

| Component | OpenCode mapping | AION status |
|---|---|---|
| Agents and prompts | Config agent fields and referenced files | ECC planner loaded as a directly selectable primary agent. The Persian adapter retains the ECC role and planning process and replaces its English example with a Persian output format. Other agents inventoried. |
| Commands | Config templates and command files | Inventoried. Command dispatch pending. |
| Instructions and skills | Instructions and skills paths | Inventoried. Runtime validation pending. |
| Hooks and tools | Local plugin build or npm module | Unloaded. Hook parity and permission behavior require validation before activation. |
| Permission auto-approval | Plugin hook | Excluded from the planner runtime. |
| Session, model and tool events | OpenCode server and SDK v2 | Implemented and exercised by integration tests. |
| Session stop, resume and approval | Session abort and permission APIs | Adapter work pending. |
| LangGraph 1.7.6 | State graph | Four-node planning workflow. Seven-layer supervisor pending. |
| OpenCode and SDK 1.19.6 | Authenticated loopback | Tested on Linux x64. Windows behavior requires testing. |
| Ollama | Loopback OpenAI-compatible API | Local provider allowlist contains Qwen3 0.6B and 4B. See verification for measured executions. |
| Tauri 2 and NSIS | Rust IPC and Windows bundling | Native executable and installation require Windows CI evidence. |
| LiteLLM, SQLite, whisper.cpp, Piper, Playwright, Tailscale | Planned adapters | Pending. Persian speech quality and voice model licenses require real evaluation. |

OpenCode configuration and API: https://opencode.ai/docs/api and https://opencode.ai/docs/permissions/
LangGraph StateGraph: https://docs.langchain.com/oss/javascript/langgraph/graph-api
Tauri NSIS: https://v2.tauri.app/distribute/windows-installer/
