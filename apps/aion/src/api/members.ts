import { z } from 'zod';
import { createEndpoint, AionError } from '../local/endpoint';
import { db } from '../local/db';
import { requireCeo } from '../server/aion';

export default createEndpoint({
  description: 'Lists, adds, updates or removes AION members (changes are CEO only)',
  inputSchema: z.object({ action: z.enum(['list', 'save', 'delete']), id: z.string().optional(), email: z.string().optional(), role: z.enum(['CEO', 'Reviewer']).optional() }),
  outputSchema: z.object({ members: z.array(z.object({ id: z.string(), email: z.string(), role: z.string() })) }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    if (input.action !== 'list') {
      const { records: ceos } = await db.aionMembers.findAll({ filters: { role: 'CEO' }, limit: 1 });
      const owner = ceos[0];
      if (input.action === 'delete' && input.id) {
        const target = await db.aionMembers.findOne({ id: input.id });
        if (target?.role === 'CEO') throw new AionError({ code: 'FORBIDDEN', message: 'Cannot remove the CEO owner.', userFacingMessage: 'The CEO owner account cannot be removed.' });
        await db.aionMembers.delete({ id: input.id });
      }
      if (input.action === 'save' && input.email) {
        const email = input.email.trim().toLowerCase();
        const current = input.id ? await db.aionMembers.findOne({ id: input.id }) : undefined;
        if ((input.role === 'CEO' && email !== owner?.email) || (current?.role === 'CEO' && email !== owner?.email)) {
          throw new AionError({ code: 'FORBIDDEN', message: 'Only one local CEO owner is allowed.', userFacingMessage: 'AION has one local CEO owner. Other invited accounts must be Reviewers.' });
        }
        const record = { email, role: email === owner?.email ? 'CEO' : 'Reviewer' };
        if (input.id) await db.aionMembers.update({ id: input.id, record });
        else await db.aionMembers.create({ record });
      }
    }
    const { records } = await db.aionMembers.findAll({ sort: [{ field: 'email', direction: 'asc' }], limit: 500 });
    return { members: records.map((m) => ({ id: m.id, email: m.email ?? '', role: m.role ?? 'Reviewer' })) };
  },
});
