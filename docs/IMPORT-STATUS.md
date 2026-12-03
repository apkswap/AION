# Source Import and Application Status — 2026-12-02

## Original uploaded archive

- Uploaded archive: `AION(1).zip`
- Size: 158,455 bytes
- SHA-256: `589880fab469d3e9f2e205e17910931e4218a462ff694c5ef765c942be6495a0`
- Static inventory: 152 entries, 435,507 uncompressed bytes
- Assessment: the archive is a Zite-oriented React/Vite starter, not a standalone Windows desktop application. See `docs/UPLOADED-SOURCE-ASSESSMENT.md`.
- A hardened 134-file copy was prepared separately in the earlier session (SHA-256: `e49f67f4a551a9740892b88301b092e25cfe282d68db2091f329ab9f714d7bbd`), but that artifact is not present in this repository.

**The original uploaded archive and its hardened copy have not been imported into this repository.** Do not describe the current tracked alpha as the uploaded archive or claim that the old Zite application has been migrated.

## Current tracked application

The repository contains a separate AION Tauri 2 + React/TypeScript alpha. Its current implemented slice is a local planning workflow using LangGraph, OpenCode, the ECC planner and an Ollama-compatible local model gateway.

This is a planning-only alpha, not the complete AION control plane. Persistent memory, a durable manager registry, real specialist-manager handoffs, plugin execution approvals, PC/VPS workers, voice, and full Windows release validation are not complete.

## GitHub state

- Repository: `apkswap/AION` (private)
- Default branch: `main`
- Main head before this PR: `e0d177cbf098c0945e7a3ee11ac02b4360ed56b1`
- Rollback refs:
  - `backup/pre-import-main-2026-12-02`
  - `backup/windows-ci-pr-1-2026-12-02`
- Working branch: `migration/import-uploaded-source-2026-12-02`
- PR #2 now contains project documentation **and code hardening of the separately tracked Tauri alpha**. It is still Draft and not merged.
- The latest hardening commit at the time of this record is `4ecb2125f1e3db765e387106e30fdfda5495fb4b`.

## Hardening applied to the tracked alpha

- Native command validation for objective length, language and local model allowlist.
- Worker process environment reduced to a runtime allowlist.
- Worker deadline and bounded stdout/event sizes.
- Local gateway restricted to loopback Ollama, with bearer authentication, request/schema/output limits and a bounded upstream timeout.
- Regression tests for denied models/credentials, endpoint restrictions, malformed and oversized requests, and output clamping.
- Windows CI now runs for pull requests and includes application tests, build, installer packaging and silent install/uninstall checks.

## Import blocker and safe next steps

The connected GitHub integration can create Git blobs and trees, but the original chat attachment bytes were not available to the repository transfer operation. The earlier chunked transfer failed integrity validation and was stopped; no partial archive was committed.

1. Transfer the exact original archive bytes to a local Git checkout or another approved upload path.
2. Verify its SHA-256 above before extraction.
3. Review the full source diff for Zite/MeAlphaPro contamination, secrets, generated files and unsafe execution before importing.
4. Keep the import on a separate branch until dependency installation, typecheck, tests, production build and Windows runtime validation pass.
5. Do not replace `main` without explicit owner approval.

## Graphify

AION Graphify indexing is intentionally deferred until the owner connects/enables `apkswap/AION`. No Graphify operation has been run against another repository.

## AION.rar Gateway parity work — 2026-12-03

The `AION.rar` archive remains a reference, not a byte-for-byte source import. Its documented Gateway interaction pattern has now been adapted into the tracked desktop alpha:

- Local execution history persisted in WebView storage, capped at 100 runs.
- Search by objective/ID and status filters.
- Re-open a saved execution's objective, model, event trace and result.
- Explicit retry-to-planner action (no automatic re-dispatch).
- Markdown evidence report export.

The implementation is in `apps/desktop/src/execution-history.ts` and `apps/desktop/src/main.tsx`. It deliberately does not import the archive's Zite API/database packages. This first history slice is local browser storage, not a SQLite-backed durable event store; SQLite migration and cross-device synchronization remain future work.
