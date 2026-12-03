import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { QUESTIONS, WELCOME, requireCeo } from '../server/aion';
import { hasModel } from '../server/llm';

export default createEndpoint({
  description: 'Starts a new project and opens the MASTER AI discovery interview',
  inputSchema: z.object({ name: z.string().min(1) }),
  outputSchema: z.object({ id: z.string() }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    const p = await zite.aionProjects.create({ record: { name: input.name, status: 'Discovery', interviewStep: 0, owner: context.user?.id ?? null } });
    await zite.aionMessages.create({ record: { project: [p.id], role: 'MASTER AI', content: `${WELCOME}\n\n**Question 1${(await hasModel('Interview')) ? '' : ` of ${QUESTIONS.length}`}** — ${QUESTIONS[0].ask}` } });
    return { id: p.id };
  },
});
