import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';

export default createEndpoint({
  description: 'Adds a review comment to a document version',
  inputSchema: z.object({ documentId: z.string(), body: z.string().min(1) }),
  outputSchema: z.object({ ok: z.boolean() }),
  execute: async ({ input, context }) => {
    await zite.aionComments.create({ record: { document: [input.documentId], body: input.body.trim(), author: context.user?.id ?? null } });
    return { ok: true };
  },
});
