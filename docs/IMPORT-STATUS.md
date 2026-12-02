# Source Import Status — 2026-12-02

## Verified source artifact

- Uploaded archive: `AION(1).zip`
- Size: 158,455 bytes
- SHA-256: `589880fab469d3e9f2e205e17910931e4218a462ff694c5ef765c942be6495a0`
- Archive inventory: 152 entries, 435,507 uncompressed bytes
- Inspection level: static source inspection only. Dependency installation/build and Windows runtime validation have not succeeded and must not be claimed.

## GitHub state

- Repository: `apkswap/AION` (private)
- Default branch: `main`
- Current `main` remains at `e0d177cbf098c0945e7a3ee11ac02b4360ed56b1`; it has not been replaced.
- Rollback refs:
  - `backup/pre-import-main-2026-12-02`
  - `backup/windows-ci-pr-1-2026-12-02`
- Working branch: `migration/import-uploaded-source-2026-12-02`
- PR #2 is documentation-only. It does not contain the uploaded archive or application source.

## Import blocker

The connected GitHub integration exposes Git blob/tree operations, including base64 blobs, but does not expose a file-handoff operation that can read the chat attachment as bytes. The earlier chunked transfer attempt failed integrity validation and was stopped. No partial archive was committed.

Do not attempt another chunked transfer without a byte-for-byte reconstruction and SHA-256 verification. Do not delete or rewrite `main` as a workaround.

## Next safe steps

1. Transfer the exact archive bytes into a local Git checkout or an approved GitHub upload path.
2. Verify the SHA-256 above before extraction.
3. Import on a new branch, not directly on `main`.
4. Inspect the complete diff for Zite/MeAlphaPro contamination, secrets, generated files and unsafe server execution before considering replacement.
5. Run dependency installation, typecheck, tests and production build; then validate the Windows installer and actual launch on Windows.
6. Only after these checks, request explicit approval before merging or replacing `main`.

## Graphify

Graphify currently lists only `apkswap/MeAlphaPro` in the active workspace. No Graphify operation has been run against that repository. To enable AION, the repository owner must open Graphify's Repositories settings and enable `apkswap/AION`; Graphify will index subsequent pushes automatically.
