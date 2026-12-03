import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { requireCeo } from '../server/aion';

export default createEndpoint({
  description: 'Creates, edits or deletes a task in the project plan',
  inputSchema: z.object({ id: z.string().optional(), projectId: z.string(), title: z.string(), team: z.string(), status: z.string(), acceptanceCriteria: z.string(), dependsOn: z.string(), dueDate: z.string().optional(), order: z.number().optional(), delete: z.boolean().optional() }),
  outputSchema: z.object({ ok: z.boolean() }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    if (input.delete && input.id) { await zite.aionPlanTasks.delete({ id: input.id }); return { ok: true }; }
    const record = { title: input.title, team: input.team, status: input.status, acceptanceCriteria: input.acceptanceCriteria, dependsOn: input.dependsOn, dueDate: input.dueDate || null, project: [input.projectId], ...(input.order != null ? { order: input.order } : {}) };
    if (input.id) await zite.aionPlanTasks.update({ id: input.id, record });
    else await zite.aionPlanTasks.create({ record });
    return { ok: true };
  },
});
