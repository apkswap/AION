import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { getRole } from '../server/aion';

export default createEndpoint({
  description: 'Adds a review comment to a document version',
  inputSchema: z.object({ documentId: z.string(), body: z.string().trim().min(1).max(5000) }),
  outputSchema: z.object({ ok: z.boolean() }),
  execute: async ({ input, context }) => {
    await getRole(context.user);
    const document = await zite.aionDocuments.findOne({ id: input.documentId });
    if (!document) throw new ZiteError({ code: 'NOT_FOUND', message: 'Document not found', userFacingMessage: 'Document not found.' });
    await zite.aionComments.create({ record: { document: [input.documentId], body: input.body.trim(), author: context.user?.id ?? null } });
    return { ok: true };
  },
});
