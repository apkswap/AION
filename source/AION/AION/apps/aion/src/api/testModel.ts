import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { requireCeo } from '../server/aion';
import { testModel } from '../server/llm';

export default createEndpoint({
  description: 'Sends a tiny prompt to a model source and records whether it answered and how fast',
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ online: z.boolean(), latencyMs: z.number(), message: z.string() }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    const m = await zite.aionModels.findOne({ id: input.id });
    if (!m) throw new ZiteError({ code: 'NOT_FOUND', message: 'nf', userFacingMessage: 'Model not found.' });
    const r = await testModel(m);
    await zite.aionModels.update({ id: m.id, record: { health: r.online ? 'Online' : 'Offline', lastLatencyMs: r.latencyMs, lastChecked: new Date().toISOString(), lastMessage: r.message } });
    return r;
  },
});
