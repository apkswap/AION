import { z } from 'zod';
import { createEndpoint } from '../local/endpoint';
import { db } from '../local/db';
import { requireCeo } from '../server/aion';

export default createEndpoint({
  description: 'Renames, changes status of, or deletes a project',
  inputSchema: z.object({ id: z.string(), name: z.string().optional(), status: z.string().optional(), delete: z.boolean().optional() }),
  outputSchema: z.object({ ok: z.boolean() }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    if (input.delete) { await db.aionProjects.delete({ id: input.id }); return { ok: true }; }
    await db.aionProjects.update({ id: input.id, record: { ...(input.name ? { name: input.name } : {}), ...(input.status ? { status: input.status } : {}) } });
    return { ok: true };
  },
});
