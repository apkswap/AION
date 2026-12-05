import { z } from 'zod';
import { createEndpoint, AionError } from '../local/endpoint';
import { db } from '../local/db';
import { requireCeo } from '../server/aion';
import { testModel } from '../server/llm';

export default createEndpoint({
  description: 'Sends a tiny prompt to a model source and records whether it answered and how fast',
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ online: z.boolean(), latencyMs: z.number(), message: z.string() }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    const m = await db.aionModels.findOne({ id: input.id });
    if (!m) throw new AionError({ code: 'NOT_FOUND', message: 'nf', userFacingMessage: 'Model not found.' });
    const r = await testModel(m);
    await db.aionModels.update({ id: m.id, record: { health: r.online ? 'Online' : 'Offline', lastLatencyMs: r.latencyMs, lastChecked: new Date().toISOString(), lastMessage: r.message } });
    return r;
  },
});
