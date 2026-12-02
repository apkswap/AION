# AION Target Architecture

## Logical flow
User -> AION Desktop -> Master Coordinator -> Specialist AI Managers -> Plugin Hub -> external plugins/services.

Results, status and evidence return to the Coordinator, which evaluates the work and reports to the user.

## Components
- **Desktop shell:** Tauri 2 + React/TypeScript; Persian-first interface.
- **Control plane:** identity, request intake, coordinator state machine, manager registry, policy checks, approvals, audit events and status reporting.
- **Master Coordinator:** task decomposition, routing, dependency tracking, retries, conflict handling and final quality gate.
- **Manager runtime:** role prompts, model routing, scoped memory, allowlisted tools and structured handoff contracts.
- **Model gateway:** routes to configured open-source/local/free models by default; blocks paid providers unless explicitly enabled by the owner.
- **Plugin Hub:** registry, manifests, capability matching, adapter protocol, credential references, health checks, timeouts, rate limits, idempotency and audit logs.
- **Memory:** local durable persistence for runs, decisions and project context, with shared and manager-scoped namespaces.
- **Workers:** local PC and optional VPS workers through a secure network layer.
- **Voice (planned):** local speech-to-text and text-to-speech. No voice capability is considered complete until Persian end-to-end testing passes.

## Candidate implementation technologies
These are candidates, not claims of existing integration: LangGraph for orchestration; OpenCode runtime and ECC for agent/skill execution; LiteLLM for model routing; Ollama for local inference; SQLite for durable local storage; Whisper.cpp and Piper for local voice; Tailscale for private PC/VPS connectivity; Playwright as an optional browser plugin. Validate compatibility, licensing, resource use and security before adoption.

## Architecture rules
- Coordinator decides who should handle a task; specialist managers decide how to handle specialist work; plugins perform external operations.
- Managers request cross-centre work through the Coordinator; they do not bypass the registry or policy layer.
- Every assignment carries an objective, inputs, scope, permitted capabilities, limits, evidence expectations and acceptance criteria.
- Every plugin call is attributable to a manager and task.
- No hidden fallback to paid models/services.
- Destructive, financial, account, credential, publishing and otherwise sensitive operations require human approval.
- State transitions and approvals must be auditable and recoverable.

## Migration note
The uploaded starter was reviewed statically. It is a React/Vite + Zite-oriented project and is not yet a standalone Tauri desktop application. The target architecture must be implemented incrementally and verified; this document does not assert that these components already exist.
