import { z } from 'zod';
import { createEndpoint } from '../local/endpoint';
import { projectContext } from '../server/gateway';
import { getRole } from '../server/aion';

export default createEndpoint({
  description: 'Returns the project memory packet that plugins receive, so work can resume from the latest state',
  inputSchema: z.object({ projectId: z.string() }),
  outputSchema: z.object({ json: z.string() }),
  execute: async ({ input, context }) => {
    await getRole(context.user);
    return { json: JSON.stringify(await projectContext(input.projectId), null, 2) };
  },
});
