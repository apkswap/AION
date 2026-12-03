# Uploaded AION RAR — UI reference assessment

The user-provided `AION.rar` was opened and inspected. It contains 147 non-empty files. The archive's UI reference is materially more complete than a static dashboard.

## Reference components

- `apps/aion/src/pages/Gateway.tsx`: execution history list, search and status filtering, dispatch/retry controls, node search, graph inspector, event timeline, and Markdown report export.
- `apps/aion/src/components/GatewayGraph.tsx`: React Flow graph with node types for request, router, tool, check, and result; status styling; pan/zoom controls; minimap; selectable nodes; and edges.
- `apps/aion/src/lib/execGraph.ts`: derives nodes, edges, and chronological events from recorded execution rows and tool attempts. It explicitly documents that it does not infer events beyond stored run rows.
- `apps/aion/src/components/NodeInspector.tsx`: execution ID, timestamps, duration, tool, policy, input/output, error, request payload, and response evidence.
- `apps/aion/src/api/listExecutions.ts`: groups stored plugin attempts into executions using Zite database rows.

## Porting boundary

The archive's Gateway history API and DB are coupled to `zitejs/api` and `zitejs/db`. They cannot be copied into the independent Tauri alpha as-is. The Tauri alpha currently emits a narrower, verifiable event set: LangGraph stages, OpenCode session metadata, completed tool events, result, and error.

The Tauri UI therefore uses actual events emitted by its current worker and must not invent plugin attempts, specialist-agent handoffs, or historical executions that its runtime does not yet persist. The visual direction has been updated toward a horizontal, node-based execution topology with selectable details and a chronological trace, using the RAR as the design and interaction reference.

## Remaining work to reach parity

1. Persist local execution records in the desktop app.
2. Add explicit event schemas for tool start/completion/failure and approval requests.
3. Build a history query and filtering layer over those local records.
4. Add evidence payloads and per-node trace details.
5. Add specialist-agent handoff events only when those agents are actually implemented.
6. Verify the Windows installer and run the installed application.

No Zite runtime, Zite authentication, or Zite database dependency from the archive is being added to the Tauri installer.

## Ported Gateway capabilities (2026-12-03)

The Tauri UI now has a local execution-history slice inspired by the archive's Gateway workflow:

- Completed and failed runs are persisted in WebView local storage (up to 100 records).
- History can be searched by objective or execution ID and filtered by running/completed/failed status.
- Selecting a record restores its objective, model, event trace and result for inspection.
- A retry action returns the saved objective and model to the planning workspace; it does not silently launch another model run.
- Each record can be exported as a Markdown report containing its execution ID, timestamps, model, objective, event timeline and result/error.

This is an adaptation of the observed interaction pattern, not a direct import of the archive's Zite-backed API. The current storage is local WebView storage, not SQLite or a synchronized database. Browser preview cannot execute the native worker, so only real desktop runs create records. The UI never fabricates historical events.
