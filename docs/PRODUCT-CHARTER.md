# AION Product Charter

## Product boundary
AION is a Windows-first control plane and management interface. It coordinates AI managers and connected plugins; it is not itself the specialist executor. Domain work is performed by specialist AI managers and the external services/plugins they are allowed to use.

## Management hierarchy
- **Master Coordinator AI:** receives the user's objective, clarifies intent, decomposes work, selects specialist managers, tracks dependencies, resolves conflicts, evaluates evidence and composes the final report.
- **Specialist AI managers:** independent management agents with defined roles, instructions, model configuration, scoped memory, permissions and acceptance criteria.
- **Plugin Hub:** discovers and routes capabilities to approved external tools and services. Plugins perform the external operations.
- **Human owner:** can inspect, pause, cancel, approve or reject. Sensitive operations require explicit approval.

## Initial configurable centres
1. Strategy and planning.
2. Research and source verification.
3. Software engineering and technical delivery.
4. Analysis and evaluation.
5. Content and communications.
6. Operations and automation.
7. Security, policy and quality assurance.

Seven is an initial proposal, not a hard-coded limit.

## Core requirements
- Persian-first text interaction; voice is a planned capability.
- Prefer open-source, local and free models. Never use a paid or metered provider or paid fallback without explicit owner approval.
- A plugin hub with manifests, capability discovery, permissions, credential references, health checks, bounded execution, retries, idempotency and audit logs.
- Each manager has a role, model policy, instructions, memory scope, permitted plugins and measurable output criteria. Managers may share a model where appropriate.
- Manager-to-manager delegation happens through the Coordinator using structured handoffs and evidence.
- Shared project memory and manager-scoped memory coexist with a durable decision log.
- Human approval gates, audit history, pause/cancel and least-privilege access.
- Windows desktop target; optional secure PC/VPS workers.
- AION remains fully independent from MeAlphaPro.

## Completion standard
A feature is complete only when implemented and verified by reproducible tests. A UI label, a configuration placeholder or documentation alone is not a working integration.
