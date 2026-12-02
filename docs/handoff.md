# Handoff protocol design

Status: proposed for supervised execution. The planning slice uses an ephemeral OpenCode session and has no persisted handoff.

A task envelope contains a task ID, optional parent ID, objective, agent role, selected model, model policy, input context, explicit files, tools allowed, workspace ID, constraints, acceptance criteria, approval requirement, output schema, lifecycle status, retry count, result, error and timestamps. Dependencies are stored as edges between task IDs.

Allowed success transitions are draft, planned, awaiting approval when required, queued, running, review and completed. A worker can report failed, blocked or cancelled. A dispatcher can grant an explicit retry and record retrying before re-queuing the task. Approval must bind the exact version of the plan and scope of the operation.

Use one SQLite transaction to acquire a worker lease and append the state transition. A unique task ID and version prevent duplicate claims. Lease expiry permits recovery, but operations with external side effects require an idempotency key and reconciliation before retry. The event history records the dispatcher, worker and human decisions and links attempt evidence to acceptance criteria.
