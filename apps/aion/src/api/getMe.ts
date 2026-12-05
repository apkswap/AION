import { z } from 'zod';
import { createEndpoint } from '../local/endpoint';
import { getRole } from '../server/aion';

export default createEndpoint({
  description: 'Returns the signed-in person and their AION role',
  inputSchema: z.object({}),
  outputSchema: z.object({ role: z.enum(['CEO', 'Reviewer']), email: z.string() }),
  execute: async ({ context }) => ({ role: await getRole(context.user), email: context.user?.email ?? '' }),
});
