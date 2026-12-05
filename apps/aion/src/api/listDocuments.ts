import { z } from 'zod';
import { createEndpoint } from '../local/endpoint';
import { db } from '../local/db';
import { getRole } from '../server/aion';

export default createEndpoint({
  description: 'Lists all document versions across projects',
  inputSchema: z.object({}),
  outputSchema: z.object({ documents: z.array(z.object({ id: z.string(), title: z.string(), kind: z.string(), version: z.number(), status: z.string(), createdAt: z.string(), projectId: z.string(), projectName: z.string(), comments: z.number() })) }),
  execute: async ({ context }) => {
    await getRole(context.user);
    const r = await db.sql({ query: `SELECT d."id", d."title", d."kind", d."version", d."status", d."createdAt", p."id" AS pid, p."name" AS pname,
      (SELECT COUNT(*) FROM "AionCommentsAionDocuments" c WHERE c."aionDocumentsId" = d."id") AS comments
      FROM "AionDocuments" d LEFT JOIN "AionDocumentsAionProjects" l ON l."aionDocumentsId" = d."id" LEFT JOIN "AionProjects" p ON p."id" = l."aionProjectsId"
      ORDER BY d."createdAt" DESC LIMIT 2000` });
    return { documents: r.rows.map((x) => ({ id: String(x.id), title: String(x.title ?? ''), kind: String(x.kind ?? ''), version: Number(x.version ?? 1), status: String(x.status ?? 'Draft'), createdAt: String(x.createdAt ?? ''), projectId: String(x.pid ?? ''), projectName: String(x.pname ?? '—'), comments: Number(x.comments ?? 0) })) };
  },
});
