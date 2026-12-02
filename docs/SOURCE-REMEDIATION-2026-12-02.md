# Source hardening pass — 2026-12-02

A patched archive was prepared from the user's uploaded `AION(1).zip`.

- Original archive SHA-256: `589880fab469d3e9f2e205e17910931e4218a462ff694c5ef765c942be6495a0`
- Patched archive SHA-256: `e49f67f4a551a9740892b88301b092e25cfe282d68db2091f329ab9f714d7bbd`
- Patched archive contains 134 files.

## Applied changes in the patched archive

1. Changed root package identity from `mealpha-pro` to `aion`.
2. Removed explicit MeAlpha Pro product/design coupling from the AION overview and source comment.
3. Restricted first-user CEO bootstrap: the first CEO must match `AION_BOOTSTRAP_OWNER_EMAIL`; an arbitrary first signed-in account is no longer promoted.
4. Imported skills now default to `allowsSensitiveData: false`.
5. Replaced the server adapter's `sh -c` command strings with structured executable + argv allow-lists using `spawn(..., { shell: false })`.
6. Made bearer authentication mandatory in the adapter.
7. Added request/output/time/cache bounds and clarified that in-memory idempotency is not durable exactly-once execution.
8. Added a root README and a standalone migration checklist.

## Checks performed

- `node --check apps/aion/server-kit/adapter.mjs`: passed.
- JSON parsing for root/app package and Zite configuration/schema files: passed.
- Scan for literal `MeAlpha Pro` / `mealpha-pro` branding in source/config/docs: no remaining matches.

## Not yet verified / not claimed

- TypeScript build and full tests were not run because dependencies are not installed and package registry access was unavailable.
- The application still depends on Zite auth/database/backend/generated runtime files; it is **not standalone**.
- Tauri 2, LangGraph, a real model-driven coordinator, specialist-manager runtime, local model execution, voice, PC/VPS workers, and Windows EXE packaging remain unimplemented.
- This patched archive is an artifact prepared for import; its source files have not yet been committed into this repository.
- No changes were made to `main`; no PR was merged.
