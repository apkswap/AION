# AION Delivery Roadmap

## Phase 0 — Safe source import and baseline
- Preserve the existing repository state on rollback branches.
- Import the uploaded starter without mixing it with MeAlphaPro.
- Remove old product metadata/schema contamination.
- Record the product boundary, architecture, source gaps and decisions.
- Add source provenance and checksum.

## Phase 1 — Control-plane foundation
- Establish a typed, testable API contract for coordinator, managers, assignments, plugin manifests, results and approvals.
- Establish a standalone Windows desktop shell and a reproducible development/test workflow.
- Replace Zite-only persistence/API assumptions with an architecture that supports local durable state.

## Phase 2 — AI management layer
- Add model/provider registry and model gateway.
- Implement the Master Coordinator with explicit durable state and recovery.
- Implement a configurable specialist manager registry, role instructions, model settings and scoped memory.
- Enforce no-paid-provider policy by default.

## Phase 3 — Plugin control plane
- Standardize plugin manifests and capability discovery.
- Add credential references, health checks, timeout/retry/rate-limit policies, idempotency and audit records.
- Enforce manager-specific plugin permissions and human approval gates.

## Phase 4 — Delegation and quality
- Add structured manager-to-manager handoff through the Coordinator.
- Add evidence-based acceptance checks, review/rework loops and failure escalation.
- Add observability, timelines and recovery after app restart.

## Phase 5 — PC/VPS and voice
- Add secure optional workers on PC/VPS.
- Add Persian local speech-to-text and text-to-speech after model/voice evaluation.
- Add browser automation as an explicitly permissioned plugin.

## Release gates
Each phase requires unit and integration tests plus acceptance criteria. Windows installer, installation, launch, upgrade and uninstall must be validated on Windows CI. End-to-end claims require live integration tests; static review alone is insufficient.
