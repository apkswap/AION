import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { first, requireCeo } from '../server/aion';

export default createEndpoint({
  description: 'Submits a document version for review, or approves/rejects it (CEO only)',
  inputSchema: z.object({ id: z.string(), action: z.enum(['submit', 'approve', 'reject']), note: z.string().optional() }),
  outputSchema: z.object({ ok: z.boolean() }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    const d = await zite.aionDocuments.findOne({ id: input.id });
    if (!d) throw new ZiteError({ code: 'NOT_FOUND', message: 'Not found', userFacingMessage: 'Document not found.' });
    if (input.action === 'submit') {
      if (d.status !== 'Draft') throw new ZiteError({ code: 'BAD_REQUEST', message: 'Not draft', userFacingMessage: 'Only drafts can be submitted for review.' });
      await zite.aionDocuments.update({ id: d.id, record: { status: 'In Review' } });
      return { ok: true };
    }
    if (d.status === 'Approved' || d.status === 'Rejected') throw new ZiteError({ code: 'BAD_REQUEST', message: 'Decided', userFacingMessage: 'This version has already been decided. Generate a new version to change it.' });
    if (input.action === 'reject' && !input.note?.trim()) throw new ZiteError({ code: 'BAD_REQUEST', message: 'Note required', userFacingMessage: 'Add a note explaining the rejection.' });
    await zite.aionDocuments.update({ id: d.id, record: { status: input.action === 'approve' ? 'Approved' : 'Rejected', decidedBy: context.user?.id ?? null, decidedAt: new Date().toISOString(), decisionNote: input.note ?? '' } });
    const pid = first(d.project);
    if (pid && input.action === 'approve' && d.kind === 'HANDOFF.md') await zite.aionProjects.update({ id: pid, record: { status: 'Approved' } });
    return { ok: true };
  },
});
