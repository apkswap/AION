import { z } from 'zod';
import { createEndpoint } from '../local/endpoint';
import { requireCeo } from '../server/aion';
import { runSpecialistManager } from '../server/managers';

const item = z.array(z.string());
export default createEndpoint({
  description: 'Runs the specialist manager assigned to a project task and records its evidence report',
  inputSchema: z.object({ projectId: z.string(), taskId: z.string() }),
  outputSchema: z.object({
    runId: z.string(),
    managerName: z.string(),
    team: z.string(),
    modelName: z.string(),
    modelId: z.string(),
    report: z.object({
      summary: z.string(),
      deliverables: item,
      evidence: item,
      risks: item,
      blockers: item,
      nextSteps: item,
      recommendedDispatches: z.array(z.object({ capability: z.string(), task: z.string(), rationale: z.string() })),
      acceptanceMet: z.boolean(),
    }),
  }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    return runSpecialistManager(input.projectId, input.taskId);
  },
});
