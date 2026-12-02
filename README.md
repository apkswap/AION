# AION Alpha 1.0

AION’s first slice is a local planning workspace with Persian and English UI. It creates a real OpenCode session with the supplied ECC planner, routes inference through an exact-model local policy and checks that OpenCode read the generated mission constraints before delivering its plan.

- [راهنمای فارسی](README.fa.md)
- [Architecture and compatibility](docs/architecture.md)
- [Verification](docs/verification.md)
- [Security](SECURITY.md)
- [Handoff protocol design](docs/handoff.md)

## Run from source

Use Node.js 24 and a local Ollama installation. Start Ollama with `OLLAMA_NO_CLOUD=1` and pull `qwen3:0.6b`. Install the Windows x64 Tauri prerequisites (Rust MSVC, Visual Studio Build Tools and WebView2).

```powershell
ollama pull qwen3:0.6b
npm ci
npm test
npm run desktop
```

For a backend smoke run in PowerShell:

```powershell
'{"objective":"Plan a small pytest project.","language":"en"}' | node scripts/worker.mjs node_modules/opencode-ai/bin/opencode.exe
```

Run `npm run test:live` with Ollama running. Run `npm run build` and `npx playwright-core install chromium --only-shell` before `npm run test:ui`. With Ollama running, `npm run test:ui:live` exercises the browser UI with the real worker and a test transport in place of native IPC. See `docs/verification.md` for current evidence and delivery limitations.
