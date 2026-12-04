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
      if (input.action === 'delete' && input.id) await db.aionMembers.delete({ id: input.id });
      if (input.action === 'save' && input.email) {
        const email = input.email.trim().toLowerCase();
        const ownerEmail = (process.env as Record<string, string | undefined>).AION_BOOTSTRAP_OWNER_EMAIL?.trim().toLowerCase();
        if (input.role === 'CEO' && email !== ownerEmail) {
          throw new AionError({ code: 'FORBIDDEN', message: 'Only the configured bootstrap owner can be CEO.', userFacingMessage: 'CEO ownership is fixed by AION_BOOTSTRAP_OWNER_EMAIL. Other members can only be Reviewers.' });
        }
        const record = { email, role: email === ownerEmail ? 'CEO' : 'Reviewer' };
        if (input.id) await db.aionMembers.update({ id: input.id, record });
        else await db.aionMembers.create({ record });
      }
    }
    const { records } = await db.aionMembers.findAll({ sort: [{ field: 'email', direction: 'asc' }], limit: 500 });
    return { members: records.map((m) => ({ id: m.id, email: m.email ?? '', role: m.role ?? 'Reviewer' })) };
  },
});
