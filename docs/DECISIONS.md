# AION Architecture Decisions

| ID | Decision | Status |
|---|---|---|
| ADR-001 | AION is a control plane, not a specialist executor. | Confirmed |
| ADR-002 | One Master Coordinator AI manages specialist AI centres. | Confirmed |
| ADR-003 | Specialist managers use approved plugins/services to perform domain work. | Confirmed |
| ADR-004 | Human owner remains in control; sensitive operations require explicit approval. | Confirmed |
| ADR-005 | Prefer open-source/local/free models; no paid fallback without approval. | Confirmed |
| ADR-006 | AION repository and application data remain independent from MeAlphaPro. | Confirmed |
| ADR-007 | Seven specialist centres are an initial proposal; centre count remains configurable. | Proposed |
| ADR-008 | Tauri 2 + React/TypeScript is the Windows desktop target. | Proposed |
| ADR-009 | LangGraph, OpenCode, ECC, LiteLLM, Ollama, SQLite, Whisper.cpp, Piper, Tailscale and Playwright are candidates pending compatibility/security validation. | Proposed |
| ADR-010 | Shared and manager-scoped memories should coexist. | Proposed |
| ADR-011 | Plugin access combines centre-specific allowlists with owner-approved shared plugins. | Proposed |
| ADR-012 | Coordinator and each specialist centre have separate AI manager identities; model weights may be shared if role and memory boundaries remain isolated. | Proposed |
