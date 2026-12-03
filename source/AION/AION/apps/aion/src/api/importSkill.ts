import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { requireCeo } from '../server/aion';

const toRaw = (u: string) => u.replace(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\//, 'https://raw.githubusercontent.com/$1/$2/');

export default createEndpoint({
  description: 'Imports a skill (e.g. an ECC SKILL.md) from a GitHub or raw URL into the plugin library',
  inputSchema: z.object({ url: z.string().url(), name: z.string().optional(), capabilities: z.array(z.string()) }),
  outputSchema: z.object({ id: z.string(), name: z.string() }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    const res = await fetch(toRaw(input.url));
    if (!res.ok) throw new ZiteError({ code: 'BAD_REQUEST', message: `fetch ${res.status}`, userFacingMessage: `Could not download that file (HTTP ${res.status}). Use a link to a single public file, e.g. .../SKILL.md` });
    const text = (await res.text()).slice(0, 90000);
    const fm = text.match(/^---\s*\n([\s\S]*?)\n---/);
    const meta = (k: string) => fm?.[1].match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))?.[1].trim().replace(/^["']|["']$/g, '');
    const name = input.name?.trim() || meta('name') || input.url.split('/').slice(-2, -1)[0] || 'Imported skill';
    const p = await zite.aionPlugins.create({ record: {
      name, kind: 'Skill', description: meta('description') ?? '', capabilities: input.capabilities, instructions: text, sourceUrl: input.url,
      allowsSensitiveData: true, enabled: true, priority: 10, health: 'Online', lastChecked: new Date().toISOString(),
    } });
    return { id: p.id, name };
  },
});
