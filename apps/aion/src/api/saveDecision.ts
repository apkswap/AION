import { z } from 'zod';
import { createEndpoint } from '../local/endpoint';
import { db } from '../local/db';
import { requireCeo } from '../server/aion';

export default createEndpoint({
  description: 'Creates, edits or deletes a decision log entry',
  inputSchema: z.object({ id: z.string().optional(), projectId: z.string(), title: z.string(), status: z.enum(['Confirmed', 'Proposed', 'Assumed', 'Open']), category: z.string(), detail: z.string(), delete: z.boolean().optional() }),
  outputSchema: z.object({ ok: z.boolean() }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    if (input.delete && input.id) { await db.aionDecisions.delete({ id: input.id }); return { ok: true }; }
    const record = { title: input.title, status: input.status, category: input.category, detail: input.detail, project: [input.projectId] };
    if (input.id) await db.aionDecisions.update({ id: input.id, record });
    else await db.aionDecisions.create({ record });
    return { ok: true };
  },
});
