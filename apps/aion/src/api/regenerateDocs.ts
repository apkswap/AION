import { z } from 'zod';
import { createEndpoint } from '../local/endpoint';
import { generateDocs, requireCeo } from '../server/aion';

export default createEndpoint({
  description: 'Drafts new versions of the Brief, HANDOFF.md and Task Plan from the current decisions',
  inputSchema: z.object({ projectId: z.string() }),
  outputSchema: z.object({ ok: z.boolean() }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    await generateDocs(input.projectId);
    return { ok: true };
  },
});
