# Verification — Alpha 1.0 planning slice

| Check | Result | Evidence |
|---|---|---|
| Frontend typecheck and production assets | PASS | `npm run build` on Linux x64 and Node 24.22.3 |
| Reject unknown model before starting OpenCode | PASS | `npm test` |
| Gateway denies unknown route, credential and model | PASS | HTTP 404, 401 and 403 respectively. Test upstream did not receive these requests. |
| Propagate upstream quota error | PASS | Deterministic upstream returned HTTP 429. |
| OpenCode session, ECC planner, tool execution and LangGraph verification | PASS | OpenCode 1.19.6 executed its built-in read on Linux. A deterministic test endpoint supplied the tool call and answer. |
| Local Ollama startup and download of Qwen3 0.6B | PASS | Ollama 0.6.8 served loopback and verified the model blob digest. |
| Local model end-to-end | See live evidence below | Separate from deterministic tests. |
| Windows 10/11 GUI and all ten pages | NOT TESTED | One planning view implemented. Windows desktop still requires verification. |
| Windows installer build and install/uninstall | NOT TESTED | Check the Windows x64 workflow for build status. |
| Paid/free cloud provider connections | NOT TESTED | This slice has no cloud route. |
| Persian voice, supervisor handoff and worker fleet | NOT TESTED | Pending implementation. |
| Persistent recovery, approval and seven-layer workflow | NOT TESTED | Pending implementation. |
| Windows CPU, RAM, installed size and installer size | NOT TESTED | Requires a measured Windows run and built installer. |

`qwen3:0.6b` weight blob from the Ollama registry is 522,640,096 bytes. It is an optional download. The Linux OpenCode binary inspected here is 215,845,040 bytes. These measurements do not represent the Windows installation.
