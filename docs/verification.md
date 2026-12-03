# Verification — Alpha 1.0 planning slice

| Check | Result | Evidence |
|---|---|---|
| Frontend typecheck and production assets | PASS | `npm run build` on Linux x64 and Node 24.22.3 |
| Unknown model, route and credential rejection | PASS | Pre-dispatch rejection and HTTP 403, 404 and 401. The upstream received none of the denied requests. |
| Upstream quota error | PASS | A deterministic upstream returned HTTP 429. |
| OpenCode session, ECC planner, built-in read and LangGraph verification | PASS | [Linux Node tests](evidence/linux-node-tests.txt). A deterministic test endpoint supplied the tool call and answer. |
| Chromium planning UI | PASS | [Browser smoke](evidence/linux-browser-smoke.txt). Persian RTL, English LTR, light theme, model and text input, no horizontal overflow on the tested narrow viewport. |
| Real model through the backend | PASS | [Live backend test](evidence/linux-ollama-live.txt). An independent run verified the OpenCode read event and Persian output using Qwen3 0.6B. |
| Real model through the planning UI | PASS | [Live browser test](evidence/linux-browser-live.txt). On Linux, Chromium received a genuine OpenCode read event and a Persian pytest plan from Qwen3 0.6B via Ollama 0.40.19. The test substitutes browser IPC for native Rust IPC. |
| Windows 10/11 native application and installer | NOT TESTED | Windows CI is defined. A completed runner execution and installer artifact were unavailable during delivery. |
| Cloud free tiers and cloud fee prevention | NOT TESTED | The only production path in this slice is the selected local model. |
| Persian voice, supervisor handoff and worker fleet | NOT TESTED | Pending implementation. |
| Persistent recovery, approval and seven-layer workflow | NOT TESTED | Pending implementation. |
| Windows CPU, RAM, installed size and installer size | NOT TESTED | Require a measured Windows run and built installer. |

An earlier run on Ollama 0.6.8 reached the session but timed out. Qwen3 4B was downloaded and executed the read in an intermediate build, but its final response timed out on this host. Qwen3 0.6B is the verified default. An intermediate run on 0.40.19 successfully read the file and returned an English answer for a Persian request. The final implementation localizes the ECC output format and rejects Persian requests when the result contains no Persian-script text.

Measured inputs include 228,056 bytes of Linux-built frontend assets, a 215,845,040-byte Linux OpenCode binary and a 522,640,096-byte optional Qwen3 0.6B weight blob. These measurements do not represent the Windows installation.


## Windows CI follow-up — 2026-12-03

The latest completed Windows x64 run (run 20) installed dependencies successfully, then passed 4 of 5 Node tests. The real OpenCode integration test timed out at 110 seconds. Its captured fixture transcript showed that OpenCode exposed the `read` tool but denied the read operation because the configured path-specific permission exceptions were not effective in the pinned Windows runtime.

A follow-up change replaces those fragile path-specific exceptions with a narrow `read: allow` permission inside a newly-created, empty temporary workspace. All other OpenCode permissions remain denied, and the only enabled tool in the first prompt is the built-in read tool. The workspace is created for one run and removed in the runtime cleanup path. This change is committed on the draft PR branch but has **not yet passed a new Windows run**.

The failed run did not reach TypeScript/Vite build, Playwright UI tests, Tauri packaging, installer smoke tests, or artifact publication. No Windows installer is available yet.

The same run reported two critical npm audit findings. The checked lockfile contains `cross-spawn@7.0.6` as a transitive dependency of `@opencode-ai/sdk@1.19.6`. That version is within the affected range for GHSA-ghv9-86vm-4v8m / CVE-2026-137199; the advisory lists `7.1.0` as the fixed 7.x line. The second critical finding has not yet been identified from the available CI output. Do not treat the dependency audit as clean until a complete `npm audit --json` report is reviewed and the resolved dependency tree is updated and re-audited.


## Dependency security remediation — 2026-12-03

The lockfile's `@opencode-ai/sdk@1.19.6` dependency pins `cross-spawn@7.0.6`. Two Windows command-injection advisories affect that version: CVE-2026-137199 / GHSA-ghv9-86vm-4v8m (fixed in 7.1.0) and CVE-2026-137197 / GHSA-w3gc-668g-rf8f (fixed in 7.1.1). The project release history also identifies 7.1.2 as the follow-up bug-fix release, so AION pins 7.1.2 rather than stopping at the first patched release. The root npm override forces the SDK's exact transitive dependency to this version; the lockfile records the official npm tarball integrity.

Windows CI now explicitly prints the complete resolved `cross-spawn` dependency tree, asserts the installed runtime version is exactly 7.1.2, and runs `npm audit --audit-level=high` before tests and packaging. This is a new release gate. The change is not considered verified until a fresh Windows run passes these checks and the complete audit output is reviewed.
