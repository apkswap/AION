import { z } from 'zod';
import { createEndpoint } from '../local/endpoint';
import { db } from '../local/db';
import { requireCeo } from '../server/aion';

const attempt = z.object({
  runId: z.string(), plugin: z.string(), attempt: z.number(), status: z.string(), error: z.string(), durationMs: z.number(),
  createdAt: z.string(), request: z.string(), response: z.string(),
});
const execution = z.object({
  id: z.string(), key: z.string(), task: z.string(), capability: z.string(), sensitive: z.boolean(), project: z.string(), projectId: z.string(),
  status: z.string(), startedAt: z.string(), endedAt: z.string(), totalMs: z.number(), attempts: z.array(attempt),
});
export type Execution = z.infer<typeof execution>;

/** Groups gateway run rows into executions: one task dispatch and every plugin attempt it made. */
export default createEndpoint({
  description: 'Lists gateway executions with every plugin attempt, for the Execution Gateway monitor',
  inputSchema: z.object({}),
  outputSchema: z.object({ executions: z.array(execution) }),
  execute: async ({ context }) => {
    await requireCeo(context.user);
    const r = await db.sql({ query: `SELECT r."id", r."task", r."capability", r."status", r."attempt", r."sensitive", r."request", r."response", r."error", r."durationMs", r."createdAt", r."idempotencyKey",
      pl."name" AS plugin, pr."name" AS project, pr."id" AS pid
      FROM "AionRuns" r
      LEFT JOIN "AionPluginsAionRuns" lp ON lp."aionRunsId" = r."id" LEFT JOIN "AionPlugins" pl ON pl."id" = lp."aionPluginsId"
      LEFT JOIN "AionProjectsAionRuns" lr ON lr."aionRunsId" = r."id" LEFT JOIN "AionProjects" pr ON pr."id" = lr."aionProjectsId"
      ORDER BY r."createdAt" ASC LIMIT 1500` });
    const out: Execution[] = [];
    const open = new Map<string, Execution>();
    for (const x of r.rows) {
      const key = String(x.idempotencyKey ?? x.id);
      const created = String(x.createdAt ?? '');
      const dur = Number(x.durationMs ?? 0);
      const att = Number(x.attempt ?? 0);
      let e = open.get(key);
      // A new dispatch starts at attempt 0/1, or when the previous one ended more than 10 minutes earlier.
      if (!e || att <= 1 || new Date(created).getTime() - new Date(e.endedAt).getTime() > 600000) {
        e = { id: String(x.id), key, task: String(x.task ?? ''), capability: String(x.capability ?? ''), sensitive: !!x.sensitive,
          project: String(x.project ?? ''), projectId: String(x.pid ?? ''), status: 'Failed',
          startedAt: new Date(new Date(created).getTime() - dur).toISOString(), endedAt: created, totalMs: 0, attempts: [] };
        open.set(key, e); out.push(e);
      }
      const status = String(x.status ?? '');
      const requestText = String(x.request ?? '');
      let managerName = '';
      try {
        const metadata = JSON.parse(requestText) as { manager?: string };
        managerName = typeof metadata.manager === 'string' ? metadata.manager : '';
      } catch { /* ordinary plugin request payload */ }
      const pluginName = String(x.plugin ?? '') || (managerName ? `Manager · ${managerName}` : '');
      e.attempts.push({ runId: String(x.id), plugin: pluginName, attempt: att, status, error: String(x.error ?? ''), durationMs: dur, createdAt: created,
        request: requestText.slice(0, 3000), response: String(x.response ?? '').slice(0, 6000) });
      e.endedAt = created;
      e.totalMs += dur;
      e.status = status === 'Analyzed' ? 'Analyzed' : status === 'Success' ? 'Success' : status === 'No Plugin' ? 'No Plugin' : e.status === 'Success' ? 'Success' : e.status === 'Analyzed' ? 'Analyzed' : 'Failed';
    }
    return { executions: out.reverse().slice(0, 200) };
  },
});
