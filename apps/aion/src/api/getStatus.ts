import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { getRole } from '../server/aion';

const n = (v: unknown) => Number(v ?? 0);

export default createEndpoint({
  description: 'Live status for the top bar: models, plugins, pending approvals and recent gateway runs',
  inputSchema: z.object({}),
  outputSchema: z.object({
    models: z.object({ total: z.number(), online: z.number(), offline: z.number(), local: z.number() }),
    plugins: z.object({ total: z.number(), online: z.number(), offline: z.number() }),
    pendingApprovals: z.number(),
    runs24h: z.object({ success: z.number(), failed: z.number(), noPlugin: z.number() }),
    lastRunAt: z.string().nullable(),
  }),
  execute: async ({ context }) => {
    await getRole(context.user);
    const [m, p, d, r] = await Promise.all([
      zite.sql({ query: `SELECT COUNT(*) FILTER (WHERE "enabled" IS NOT FALSE) AS total, COUNT(*) FILTER (WHERE "enabled" IS NOT FALSE AND "health"='Online') AS online, COUNT(*) FILTER (WHERE "enabled" IS NOT FALSE AND "health"='Offline') AS offline, COUNT(*) FILTER (WHERE "enabled" IS NOT FALSE AND "location"='Local') AS local FROM "AionModels"` }),
      zite.sql({ query: `SELECT COUNT(*) FILTER (WHERE "enabled" IS NOT FALSE) AS total, COUNT(*) FILTER (WHERE "enabled" IS NOT FALSE AND "health"='Online') AS online, COUNT(*) FILTER (WHERE "enabled" IS NOT FALSE AND "health"='Offline') AS offline FROM "AionPlugins"` }),
      zite.sql({ query: `SELECT COUNT(*) AS c FROM "AionDocuments" WHERE "status"='In Review'` }),
      zite.sql({ query: `SELECT COUNT(*) FILTER (WHERE "status"='Success' AND "createdAt" > now() - interval '24 hours') AS s, COUNT(*) FILTER (WHERE "status"='Failed' AND "createdAt" > now() - interval '24 hours') AS f, COUNT(*) FILTER (WHERE "status"='No Plugin' AND "createdAt" > now() - interval '24 hours') AS np, MAX("createdAt") AS last FROM "AionRuns"` }),
    ]);
    const M = m.rows[0] ?? {}, P = p.rows[0] ?? {}, R = r.rows[0] ?? {};
    return {
      models: { total: n(M.total), online: n(M.online), offline: n(M.offline), local: n(M.local) },
      plugins: { total: n(P.total), online: n(P.online), offline: n(P.offline) },
      pendingApprovals: n(d.rows[0]?.c),
      runs24h: { success: n(R.s), failed: n(R.f), noPlugin: n(R.np) },
      lastRunAt: R.last ? String(R.last) : null,
    };
  },
});
