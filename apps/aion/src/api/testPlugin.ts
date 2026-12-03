import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { requireCeo } from '../server/aion';
import { authHeaders, baseOf, timedFetch } from '../server/gateway';

export default createEndpoint({
  description: 'Checks a plugin is reachable and reads its manifest to learn what it can do',
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({ online: z.boolean(), message: z.string(), capabilities: z.array(z.string()) }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    const p = await zite.aionPlugins.findOne({ id: input.id });
    if (!p) throw new ZiteError({ code: 'NOT_FOUND', message: 'nf', userFacingMessage: 'Plugin not found.' });
    if (p.kind === 'Skill') return { online: p.enabled === true, message: p.enabled === true ? 'Skill is enabled; its instructions are available to matching plugin dispatches.' : 'Skill is disabled. Review it and enable it explicitly before use.', capabilities: p.capabilities ?? [] };
    const base = baseOf(p);
    let online = false, message = '', caps = p.capabilities ?? [], manifest = p.manifest ?? '', description = p.description ?? '';
    try {
      const h = await timedFetch(`${base}/health`, { headers: authHeaders(p) }, 10);
      online = h.ok;
      message = h.ok ? 'Online' : `Health check returned ${h.status}`;
      if (h.ok) {
        const m = await timedFetch(`${base}/manifest`, { headers: authHeaders(p) }, 10);
        if (m.ok) {
          const text = await m.text();
          manifest = text.slice(0, 20000);
          try {
            const j = JSON.parse(text) as { capabilities?: string[]; description?: string };
            if (Array.isArray(j.capabilities)) caps = [...new Set([...caps, ...j.capabilities.map(String)])];
            if (!description && j.description) description = String(j.description);
            message = `Online · manifest read (${caps.length} capabilities)`;
          } catch { message = 'Online · manifest is not valid JSON'; }
        } else message = 'Online · no /manifest (capabilities set manually)';
      }
    } catch (e) {
      message = (e as Error).name === 'AbortError' ? 'Timed out after 10s' : `Unreachable: ${(e as Error).message}`;
    }
    await zite.aionPlugins.update({ id: p.id, record: { health: online ? 'Online' : 'Offline', lastChecked: new Date().toISOString(), capabilities: caps, manifest, description } });
    return { online, message, capabilities: caps };
  },
});
