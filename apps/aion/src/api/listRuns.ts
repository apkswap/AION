import { z } from 'zod';
import { createEndpoint } from '../local/endpoint';
import { db } from '../local/db';
import { requireCeo } from '../server/aion';

export default createEndpoint({
  description: 'Lists gateway runs, optionally for one project',
  inputSchema: z.object({ projectId: z.string().optional() }),
  outputSchema: z.object({ runs: z.array(z.object({ id: z.string(), task: z.string(), capability: z.string(), status: z.string(), attempt: z.number(), sensitive: z.boolean(), plugin: z.string(), project: z.string(), projectId: z.string(), response: z.string(), error: z.string(), durationMs: z.number(), createdAt: z.string(), idempotencyKey: z.string() })) }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    const r = await db.sql({ query: `SELECT r."id", r."task", r."capability", r."status", r."attempt", r."sensitive", r."response", r."error", r."durationMs", r."createdAt", r."idempotencyKey", r."request",
      pl."name" AS plugin, pr."name" AS project, pr."id" AS pid
      FROM "AionRuns" r
      LEFT JOIN "AionPluginsAionRuns" lp ON lp."aionRunsId" = r."id" LEFT JOIN "AionPlugins" pl ON pl."id" = lp."aionPluginsId"
      LEFT JOIN "AionProjectsAionRuns" lr ON lr."aionRunsId" = r."id" LEFT JOIN "AionProjects" pr ON pr."id" = lr."aionProjectsId"
      WHERE ($1::text IS NULL OR pr."id"::text = $1)
      ORDER BY r."createdAt" DESC LIMIT 300`, params: [input.projectId ?? null] });
    return { runs: r.rows.map((x) => {
      let managerName = '';
      try {
        const metadata = JSON.parse(String(x.request ?? '')) as { manager?: string };
        managerName = typeof metadata.manager === 'string' ? metadata.manager : '';
      } catch { /* ordinary plugin request payload */ }
      return {
        id: String(x.id), task: String(x.task ?? ''), capability: String(x.capability ?? ''),
        status: String(x.status ?? ''), attempt: Number(x.attempt ?? 0), sensitive: !!x.sensitive,
        plugin: String(x.plugin ?? '') || (managerName ? `Manager · ${managerName}` : '—'),
        project: String(x.project ?? '—'), projectId: String(x.pid ?? ''),
        response: String(x.response ?? ''), error: String(x.error ?? ''),
        durationMs: Number(x.durationMs ?? 0), createdAt: String(x.createdAt ?? ''),
        idempotencyKey: String(x.idempotencyKey ?? ''),
      };
    }) };
  },
});
