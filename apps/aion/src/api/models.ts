import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { getRole, requireCeo } from '../server/aion';

const model = z.object({
  id: z.string(), name: z.string(), provider: z.string(), baseUrl: z.string(), model: z.string(), secretName: z.string(),
  location: z.string(), allowProjectData: z.boolean(), paid: z.boolean(), roles: z.array(z.string()), enabled: z.boolean(),
  priority: z.number(), health: z.string(), lastLatencyMs: z.number().nullable(), lastChecked: z.string(), lastMessage: z.string(),
});

const bad = (m: string) => new ZiteError({ code: 'BAD_REQUEST', message: m, userFacingMessage: m });

export default createEndpoint({
  description: 'Lists, saves or deletes the AI model sources AION can use (changes are CEO only)',
  inputSchema: z.object({ action: z.enum(['list', 'save', 'delete']), model: model.partial().optional(), id: z.string().optional() }),
  outputSchema: z.object({ models: z.array(model), legacySecret: z.boolean() }),
  execute: async ({ input, context }) => {
    await getRole(context.user);
    if (input.action === 'delete' && input.id) { await requireCeo(context.user); await zite.aionModels.delete({ id: input.id }); }
    if (input.action === 'save' && input.model) {
      await requireCeo(context.user);
      const { id, health: _h, lastChecked: _c, lastLatencyMs: _l, lastMessage: _m, ...m } = input.model;
      if (!m.name?.trim()) throw bad('Give the model a name.');
      if (!m.baseUrl || !/^https?:\/\//.test(m.baseUrl)) throw bad('Base URL must start with http:// or https://');
      if (m.secretName && !/^ZITE_[A-Z0-9_]+$/.test(m.secretName)) throw bad('Secret name must look like ZITE_MY_MODEL_KEY.');
      const record = { ...m, allowProjectData: m.location === 'Local' ? true : !!m.allowProjectData };
      if (id) await zite.aionModels.update({ id, record });
      else await zite.aionModels.create({ record: { health: 'Unknown', enabled: true, priority: 10, ...record } });
    }
    const { records } = await zite.aionModels.findAll({ sort: [{ field: 'priority', direction: 'asc' }], limit: 100 });
    return {
      legacySecret: !!(process.env as Record<string, string | undefined>).ZITE_AION_LLM_URL,
      models: records.map((r) => ({
        id: r.id, name: r.name ?? '', provider: r.provider ?? 'Ollama', baseUrl: r.baseUrl ?? '', model: r.model ?? '', secretName: r.secretName ?? '',
        location: r.location ?? 'Local', allowProjectData: !!r.allowProjectData, paid: !!r.paid, roles: r.roles ?? [], enabled: r.enabled !== false,
        priority: r.priority ?? 10, health: r.health ?? 'Unknown', lastLatencyMs: r.lastLatencyMs ?? null, lastChecked: r.lastChecked ?? '', lastMessage: r.lastMessage ?? '',
      })),
    };
  },
});
