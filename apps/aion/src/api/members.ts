import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { requireCeo } from '../server/aion';

export default createEndpoint({
  description: 'Lists, adds, updates or removes AION members (changes are CEO only)',
  inputSchema: z.object({ action: z.enum(['list', 'save', 'delete']), id: z.string().optional(), email: z.string().optional(), role: z.enum(['CEO', 'Reviewer']).optional() }),
  outputSchema: z.object({ members: z.array(z.object({ id: z.string(), email: z.string(), role: z.string() })) }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    if (input.action !== 'list') {
      await requireCeo(context.user);
      if (input.action === 'delete' && input.id) await zite.aionMembers.delete({ id: input.id });
      if (input.action === 'save' && input.email) {
        const email = input.email.trim().toLowerCase();
        const ownerEmail = (process.env as Record<string, string | undefined>).AION_BOOTSTRAP_OWNER_EMAIL?.trim().toLowerCase();
        if (input.role === 'CEO' && email !== ownerEmail) {
          throw new ZiteError({ code: 'FORBIDDEN', message: 'Only the configured bootstrap owner can be CEO.', userFacingMessage: 'CEO ownership is fixed by AION_BOOTSTRAP_OWNER_EMAIL. Other members can only be Reviewers.' });
        }
        const record = { email, role: email === ownerEmail ? 'CEO' : 'Reviewer' };
        if (input.id) await zite.aionMembers.update({ id: input.id, record });
        else await zite.aionMembers.create({ record });
      }
    }
    const { records } = await zite.aionMembers.findAll({ sort: [{ field: 'email', direction: 'asc' }], limit: 500 });
    return { members: records.map((m) => ({ id: m.id, email: m.email ?? '', role: m.role ?? 'Reviewer' })) };
  },
});
