import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { getRole, requireCeo } from '../server/aion';

const plugin = z.object({
  id: z.string(), name: z.string(), kind: z.string(), baseUrl: z.string(), description: z.string(), capabilities: z.array(z.string()),
  allowsSensitiveData: z.boolean(), enabled: z.boolean(), priority: z.number(), secretName: z.string(), timeoutSeconds: z.number(),
  health: z.string(), lastChecked: z.string(), manifest: z.string(), instructions: z.string(), sourceUrl: z.string(),
});

export default createEndpoint({
  description: 'Lists, saves or deletes connected plugins (changes are CEO only)',
  inputSchema: z.object({ action: z.enum(['list', 'save', 'delete']), plugin: plugin.partial().optional(), id: z.string().optional() }),
  outputSchema: z.object({ plugins: z.array(plugin) }),
  execute: async ({ input, context }) => {
    await getRole(context.user);
    if (input.action === 'delete' && input.id) { await requireCeo(context.user); await zite.aionPlugins.delete({ id: input.id }); }
    if (input.action === 'save' && input.plugin) {
      await requireCeo(context.user);
      const { id, health, lastChecked, ...p } = input.plugin;
      if (p.secretName && !/^ZITE_[A-Z0-9_]+$/.test(p.secretName)) throw new ZiteError({ code: 'BAD_REQUEST', message: 'bad secret', userFacingMessage: 'Secret name must look like ZITE_MY_TOOL_KEY.' });
      if (p.kind === 'HTTP Service' && p.baseUrl) {
        let url: URL;
        try { url = new URL(p.baseUrl); }
        catch { throw new ZiteError({ code: 'BAD_REQUEST', message: 'invalid plugin URL', userFacingMessage: 'Enter a valid plugin base URL.' }); }
        const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
        if (
          (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
          url.username || url.password || url.search || url.hash
        ) throw new ZiteError({
          code: 'BAD_REQUEST',
          message: 'unsafe plugin URL',
          userFacingMessage: 'Remote plugins must use HTTPS. HTTP is allowed only for localhost/loopback services.',
        });
      }
      const record = { ...p, baseUrl: p.baseUrl || null, sourceUrl: p.sourceUrl || null };
      if (id) await zite.aionPlugins.update({ id, record });
      else await zite.aionPlugins.create({ record: { health: 'Unknown', enabled: true, priority: 10, timeoutSeconds: 60, ...record } });
    }
    const { records } = await zite.aionPlugins.findAll({ sort: [{ field: 'priority', direction: 'asc' }], limit: 500 });
    return {
      plugins: records.map((r) => ({
        id: r.id, name: r.name ?? '', kind: r.kind ?? 'HTTP Service', baseUrl: r.baseUrl ?? '', description: r.description ?? '', capabilities: r.capabilities ?? [],
        allowsSensitiveData: !!r.allowsSensitiveData, enabled: r.enabled !== false, priority: r.priority ?? 10, secretName: r.secretName ?? '', timeoutSeconds: r.timeoutSeconds ?? 60,
        health: r.health ?? 'Unknown', lastChecked: r.lastChecked ?? '', manifest: r.manifest ?? '', instructions: r.instructions ?? '', sourceUrl: r.sourceUrl ?? '',
      })),
    };
  },
});
