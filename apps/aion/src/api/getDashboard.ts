import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { getRole } from '../server/aion';

const num = (v: unknown) => Number(v ?? 0);

export default createEndpoint({
  description: 'Lists projects with counts and the headline numbers for the dashboard',
  inputSchema: z.object({}),
  outputSchema: z.object({
    kpis: z.object({ active: z.number(), inReview: z.number(), approved: z.number(), openDecisions: z.number(), blockedTasks: z.number() }),
    projects: z.array(z.object({ id: z.string(), name: z.string(), objective: z.string(), status: z.string(), step: z.number(), createdAt: z.string(), docs: z.number(), openDecisions: z.number(), tasks: z.number(), doneTasks: z.number() })),
  }),
  execute: async ({ context }) => {
    await getRole(context.user);
    const [p, k] = await Promise.all([
      zite.sql({ query: `SELECT p."id", p."name", p."objective", p."status", p."interviewStep", p."createdAt",
        (SELECT COUNT(*) FROM "AionDocumentsAionProjects" l WHERE l."aionProjectsId" = p."id") AS docs,
        (SELECT COUNT(*) FROM "AionDecisionsAionProjects" l JOIN "AionDecisions" d ON d."id" = l."aionDecisionsId" WHERE l."aionProjectsId" = p."id" AND d."status" = 'Open') AS open_dec,
        (SELECT COUNT(*) FROM "AionPlanTasksAionProjects" l WHERE l."aionProjectsId" = p."id") AS tasks,
        (SELECT COUNT(*) FROM "AionPlanTasksAionProjects" l JOIN "AionPlanTasks" t ON t."id" = l."aionPlanTasksId" WHERE l."aionProjectsId" = p."id" AND t."status" = 'Done') AS done
        FROM "AionProjects" p ORDER BY p."createdAt" DESC LIMIT 500` }),
      zite.sql({ query: `SELECT
        (SELECT COUNT(*) FROM "AionProjects" WHERE "status" IS DISTINCT FROM 'Archived') AS active,
        (SELECT COUNT(*) FROM "AionDocuments" WHERE "status" = 'In Review') AS in_review,
        (SELECT COUNT(*) FROM "AionDocuments" WHERE "status" = 'Approved') AS approved,
        (SELECT COUNT(*) FROM "AionDecisions" WHERE "status" = 'Open') AS open_dec,
        (SELECT COUNT(*) FROM "AionPlanTasks" WHERE "status" = 'Blocked') AS blocked` }),
    ]);
    const r = k.rows[0] ?? {};
    return {
      kpis: { active: num(r.active), inReview: num(r.in_review), approved: num(r.approved), openDecisions: num(r.open_dec), blockedTasks: num(r.blocked) },
      projects: p.rows.map((x) => ({ id: String(x.id), name: String(x.name ?? 'Untitled'), objective: String(x.objective ?? ''), status: String(x.status ?? 'Discovery'), step: num(x.interviewStep), createdAt: String(x.createdAt ?? ''), docs: num(x.docs), openDecisions: num(x.open_dec), tasks: num(x.tasks), doneTasks: num(x.done) })),
    };
  },
});
