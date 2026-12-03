import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { getRole, projectData } from '../server/aion';
import { interviewTotal } from '../server/interview';

const dec = z.object({ id: z.string(), title: z.string(), status: z.string(), category: z.string(), detail: z.string() });
const task = z.object({ id: z.string(), title: z.string(), team: z.string(), status: z.string(), acceptanceCriteria: z.string(), dependsOn: z.string(), dueDate: z.string(), order: z.number() });

export default createEndpoint({
  description: 'Loads a project with its conversation, decisions, tasks and documents',
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({
    project: z.object({ id: z.string(), name: z.string(), objective: z.string(), status: z.string(), step: z.number(), total: z.number() }),
    messages: z.array(z.object({ id: z.string(), role: z.string(), content: z.string(), createdAt: z.string() })),
    decisions: z.array(dec), tasks: z.array(task),
    documents: z.array(z.object({ id: z.string(), title: z.string(), kind: z.string(), version: z.number(), status: z.string(), createdAt: z.string() })),
  }),
  execute: async ({ input, context }) => {
    await getRole(context.user);
    const p = await zite.aionProjects.findOne({ id: input.id });
    if (!p) throw new ZiteError({ code: 'NOT_FOUND', message: 'Not found', userFacingMessage: 'Project not found.' });
    const [msgs, data] = await Promise.all([
      zite.aionMessages.findAll({ filters: { project: input.id }, sort: [{ field: 'createdAt', direction: 'asc' }], limit: 2000 }),
      projectData(input.id),
    ]);
    return {
      project: { id: p.id, name: p.name ?? 'Untitled', objective: p.objective ?? '', status: p.status ?? 'Discovery', step: p.interviewStep ?? 0, total: await interviewTotal() },
      messages: msgs.records.map((m) => ({ id: m.id, role: m.role ?? 'MASTER AI', content: m.content ?? '', createdAt: m.createdAt ?? '' })),
      decisions: data.decisions.map((d) => ({ id: d.id, title: d.title ?? '', status: d.status ?? 'Open', category: d.category ?? '', detail: d.detail ?? '' })),
      tasks: data.tasks.map((t) => ({ id: t.id, title: t.title ?? '', team: t.team ?? '', status: t.status ?? 'Todo', acceptanceCriteria: t.acceptanceCriteria ?? '', dependsOn: t.dependsOn ?? '', dueDate: t.dueDate ?? '', order: t.order ?? 0 })),
      documents: data.docs.map((d) => ({ id: d.id, title: d.title ?? '', kind: d.kind ?? '', version: d.version ?? 1, status: d.status ?? 'Draft', createdAt: d.createdAt ?? '' }))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    };
  },
});
