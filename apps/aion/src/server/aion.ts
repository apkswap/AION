import { zite } from 'zitejs/db';
import { ZiteError } from 'zitejs/backend';

export const QUESTIONS: { category: string; title: string; ask: string }[] = [
  { category: 'Scope', title: 'First objective & completion result', ask: 'What is the first objective you want to give MASTER AI, and what concrete result would make you consider it complete?' },
  { category: 'Deliverables', title: 'First-release output', ask: 'What should the first release actually produce — documents only, repository changes, browser tasks, or something else?' },
  { category: 'Authority', title: 'Users, reviewers and approvers', ask: 'Who will use this project, who can review, and who has authority to approve?' },
  { category: 'Data', title: 'Data sensitivity & storage', ask: 'How sensitive is the project data, and where is it allowed to be stored?' },
  { category: 'Models', title: 'Allowed model providers', ask: 'Which AI model providers may receive project data, and which steps must stay on local models?' },
  { category: 'Hosting', title: 'Hosting & hardware', ask: 'Where will this run (server, hardware, GPU/memory)?' },
  { category: 'Budget', title: 'Monthly budget', ask: 'What is the monthly budget for hosting and model usage?' },
  { category: 'Done criteria', title: 'Completed / blocked / failed', ask: 'What counts as a completed project, a blocked task, and a failed run?' },
  { category: 'Constraints', title: 'Deadlines, constraints & risks', ask: 'Any deadlines, hard constraints, or known risks I should plan around?' },
];

export const WELCOME = "I'm MASTER AI. I'll run a discovery interview, log every decision, then draft a Project Brief, HANDOFF.md and Task Plan for your review. Type \"skip\" to leave any answer open.";

export type Role = 'CEO' | 'Reviewer';

export async function getRole(user: { email: string } | null | undefined): Promise<Role> {
  if (!user?.email?.trim()) {
    throw new ZiteError({ code: 'UNAUTHORIZED', message: 'Not signed in', userFacingMessage: 'Please sign in.' });
  }

  const email = user.email.trim().toLowerCase();
  const bootstrapOwner = (process.env as Record<string, string | undefined>)
    .AION_BOOTSTRAP_OWNER_EMAIL?.trim().toLowerCase();
  if (!bootstrapOwner) {
    throw new ZiteError({
      code: 'FORBIDDEN',
      message: 'AION_BOOTSTRAP_OWNER_EMAIL is not configured.',
      userFacingMessage: 'AION owner setup is incomplete. The administrator must configure AION_BOOTSTRAP_OWNER_EMAIL before anyone can receive AION access.',
    });
  }

  const { records } = await zite.aionMembers.findAll({ limit: 500 });
  const me = records.find((record) => record.email?.trim().toLowerCase() === email);

  // The configured owner is authoritative. This also repairs any CEO record
  // created by the old first-login bootstrap behavior.
  if (email === bootstrapOwner) {
    await Promise.all(records
      .filter((record) => record.role === 'CEO' && record.email?.trim().toLowerCase() !== bootstrapOwner)
      .map((record) => zite.aionMembers.update({ id: record.id, record: { role: 'Reviewer' } })));
    if (me) {
      if (me.role !== 'CEO') await zite.aionMembers.update({ id: me.id, record: { role: 'CEO' } });
    } else {
      await zite.aionMembers.create({ record: { email, role: 'CEO' } });
    }
    return 'CEO';
  }

  if (me?.role === 'CEO') {
    await zite.aionMembers.update({ id: me.id, record: { role: 'Reviewer' } });
    return 'Reviewer';
  }
  if (me) return 'Reviewer';
  await zite.aionMembers.create({ record: { email, role: 'Reviewer' } });
  return 'Reviewer';
}

export async function requireCeo(user: { email: string } | null | undefined) {
  if ((await getRole(user)) !== 'CEO') throw new ZiteError({ code: 'FORBIDDEN', message: 'CEO only', userFacingMessage: 'Only the CEO can do this.' });
}

export const first = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);

export async function projectData(projectId: string) {
  const [decisions, tasks, docs] = await Promise.all([
    zite.aionDecisions.findAll({ filters: { project: projectId }, sort: [{ field: 'createdAt', direction: 'asc' }], limit: 500 }),
    zite.aionPlanTasks.findAll({ filters: { project: projectId }, sort: [{ field: 'order', direction: 'asc' }], limit: 500 }),
    zite.aionDocuments.findAll({ filters: { project: projectId }, limit: 500 }),
  ]);
  return { decisions: decisions.records, tasks: tasks.records, docs: docs.records };
}

const DEFAULT_TASKS = [
  { title: 'Approve Project Brief and HANDOFF.md', team: 'Executive', acceptanceCriteria: 'CEO approves a specific document version.', dependsOn: '' },
  { title: 'Stand up local server and knowledge-graph store', team: 'Operations', acceptanceCriteria: 'State persists across restarts; session resumes from last step.', dependsOn: 'Approve Project Brief and HANDOFF.md' },
  { title: 'Build model gateway with sensitivity routing', team: 'Engineering', acceptanceCriteria: 'Sensitive steps never route to cloud models, including fallbacks; usage is logged.', dependsOn: 'Stand up local server and knowledge-graph store' },
  { title: 'Evaluate shortlisted models on discovery cases', team: 'Research', acceptanceCriteria: 'Pass rate, cost per successful task and latency reported on identical inputs.', dependsOn: 'Build model gateway with sensitivity routing' },
  { title: 'Persistent projects/tasks with one worker and evidence', team: 'Engineering', acceptanceCriteria: 'Each task stores evidence and passes an acceptance check before reporting.', dependsOn: 'Evaluate shortlisted models on discovery cases' },
  { title: 'Executive report to CEO', team: 'Product', acceptanceCriteria: 'Report covers outcomes, costs, risks and decisions.', dependsOn: 'Persistent projects/tasks with one worker and evidence' },
];

export async function ensureTasks(projectId: string, existing: number) {
  if (existing > 0) return;
  await zite.aionPlanTasks.bulkCreate({
    records: DEFAULT_TASKS.map((t, i) => ({ ...t, project: [projectId], status: 'Todo', order: i + 1 })),
  });
}

type D = { title?: string; status?: string; category?: string; detail?: string };
type T = { title?: string; team?: string; status?: string; acceptanceCriteria?: string; dependsOn?: string; dueDate?: string };

const list = (ds: D[], status: string) =>
  ds.filter((d) => d.status === status).map((d) => `- **${d.title}** (${d.category ?? 'General'}): ${d.detail || '—'}`).join('\n') || '- None';

export function briefMd(name: string, objective: string, ds: D[], v: number) {
  return `# Project Brief — ${name}\n\n_Version ${v} · Draft for CEO review_\n\n## Objective\n${objective || '—'}\n\n## Confirmed\n${list(ds, 'Confirmed')}\n\n## Proposed\n${list(ds, 'Proposed')}\n\n## Assumed\n${list(ds, 'Assumed')}\n\n## Open\n${list(ds, 'Open')}\n`;
}

export function taskPlanMd(name: string, ts: T[], v: number) {
  const rows = ts.map((t, i) => `| ${i + 1} | ${t.title} | ${t.team ?? ''} | ${t.status ?? ''} | ${t.dependsOn || '—'} | ${t.acceptanceCriteria || '—'} |`).join('\n');
  return `# Task Plan — ${name}\n\n_Version ${v}_\n\n| # | Task | Team | Status | Depends on | Acceptance criteria |\n|---|---|---|---|---|---|\n${rows}\n`;
}

export function handoffMd(name: string, objective: string, ds: D[], ts: T[], v: number) {
  const open = ds.filter((d) => d.status === 'Open' || d.status === 'Assumed');
  return `# HANDOFF.md — Draft for CEO Review

_Project: ${name} · Version ${v} · Status: Draft until the CEO explicitly approves_

## 1. Executive summary and decisions requested
${objective || '—'}

Decisions requested from the CEO:
${open.map((d) => `- ${d.title}`).join('\n') || '- None outstanding'}

## 2. Project Brief and first-release scope
${list(ds, 'Confirmed')}

## 3. Current implementation audit
AION source inventory: React/Vite console, AI-driven discovery interview, decision log, versioned project documents, plugin gateway, model registry and execution history. The current backend is Zite-coupled; local-first desktop persistence and standalone runtime migration remain separate delivery work. This handoff is grounded in the supplied AION source inventory; no separate product repository was used as the working source.

## 4. Organization design and approval boundaries
- **CEO** — gives objectives, answers questions, sole approver of documents and consequential actions.
- **Reviewers** — read and comment; cannot approve.
- **MASTER AI** — runs discovery, logs decisions, drafts documents; cannot approve its own output.
- Approval binds to one specific document version; a new version requires a new approval.

## 5. Architecture, data flow and failure handling
CEO → MASTER AI (discovery) → decision log → central gateway ("brain") → tool/model selection → validation → versioned document → CEO approval.
- All project state stored locally; sessions resume from the last recorded interview step.
- Each step is tagged sensitive / non-sensitive; sensitive steps use local models only, and fallbacks obey the same rule.
- Timeout or failure: the step stays at its last committed state and can be retried; documents are append-only versions, so retries never overwrite approved work.
- Rejection: the version is marked Rejected with the CEO's note; MASTER AI drafts a new version.

## 6. Tool and model decisions
${list(ds.filter((d) => ['Models', 'Hosting', 'Budget', 'Data'].includes(d.category ?? '')), 'Confirmed')}
Benchmarks pending: pass rate, cost per successful task, time to completion on identical inputs.

## 7. Phased backlog (dependency order)
${ts.map((t, i) => `${i + 1}. ${t.title} — ${t.team}${t.dependsOn ? ` (after: ${t.dependsOn})` : ''}`).join('\n')}

## 8. Test strategy and acceptance criteria
${ts.map((t) => `- ${t.title}: ${t.acceptanceCriteria || '—'}`).join('\n')}
GitHub Actions: lint, typecheck, unit tests and a data-policy routing test on every pull request; a failing check blocks merge.

## 9. Assumptions, open decisions and blockers
${open.map((d) => `- [${d.status}] ${d.title}: ${d.detail || '—'}`).join('\n') || '- None'}

## 10. First implementation task (once approved)
${ts[1]?.title ?? ts[0]?.title ?? '—'}
`;
}

export async function generateDocs(projectId: string) {
  const project = await zite.aionProjects.findOne({ id: projectId });
  if (!project) throw new ZiteError({ code: 'NOT_FOUND', message: 'Project not found', userFacingMessage: 'Project not found.' });
  let { decisions, tasks, docs } = await projectData(projectId);
  if (tasks.length === 0) {
    await ensureTasks(projectId, 0);
    tasks = (await projectData(projectId)).tasks;
  }
  const next = (kind: string) => Math.max(0, ...docs.filter((d) => d.kind === kind).map((d) => d.version ?? 0)) + 1;
  const name = project.name ?? 'Untitled';
  const obj = project.objective ?? '';
  const vb = next('Project Brief'), vh = next('HANDOFF.md'), vt = next('Task Plan');
  await zite.aionDocuments.bulkCreate({
    records: [
      { title: `Project Brief v${vb}`, kind: 'Project Brief', version: vb, content: briefMd(name, obj, decisions, vb), status: 'Draft', project: [projectId] },
      { title: `HANDOFF.md v${vh}`, kind: 'HANDOFF.md', version: vh, content: handoffMd(name, obj, decisions, tasks, vh), status: 'Draft', project: [projectId] },
      { title: `Task Plan v${vt}`, kind: 'Task Plan', version: vt, content: taskPlanMd(name, tasks, vt), status: 'Draft', project: [projectId] },
    ],
  });
  await zite.aionProjects.update({ id: projectId, record: { status: 'In Review' } });
}
