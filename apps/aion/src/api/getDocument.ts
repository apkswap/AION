import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { first, getRole } from '../server/aion';

export default createEndpoint({
  description: 'Loads one document version with its comments and sibling versions',
  inputSchema: z.object({ id: z.string() }),
  outputSchema: z.object({
    document: z.object({ id: z.string(), title: z.string(), kind: z.string(), version: z.number(), status: z.string(), content: z.string(), createdAt: z.string(), decidedBy: z.string(), decidedAt: z.string(), decisionNote: z.string(), projectId: z.string(), projectName: z.string() }),
    comments: z.array(z.object({ id: z.string(), body: z.string(), author: z.string(), createdAt: z.string() })),
    versions: z.array(z.object({ id: z.string(), version: z.number(), status: z.string() })),
  }),
  execute: async ({ input, context }) => {
    await getRole(context.user);
    const d = await zite.aionDocuments.findOne({ id: input.id });
    if (!d) throw new ZiteError({ code: 'NOT_FOUND', message: 'Not found', userFacingMessage: 'Document not found.' });
    const pid = first(d.project) ?? '';
    const [comments, siblings, project, users] = await Promise.all([
      zite.aionComments.findAll({ filters: { document: d.id }, sort: [{ field: 'createdAt', direction: 'asc' }], limit: 500 }),
      pid ? zite.aionDocuments.findAll({ filters: { project: pid, kind: d.kind }, fields: ['version', 'status'], limit: 500 }) : Promise.resolve({ records: [] as { id: string; version?: number; status?: string }[] }),
      pid ? zite.aionProjects.findOne({ id: pid }) : Promise.resolve(undefined),
      zite.auth.findAllUsers({ limit: 500 }),
    ]);
    const nameOf = (id?: string | string[]) => { const u = users.records.find((x) => x.id === first(id)); return u ? (u.name || u.email) : ''; };
    return {
      document: { id: d.id, title: d.title ?? '', kind: d.kind ?? '', version: d.version ?? 1, status: d.status ?? 'Draft', content: d.content ?? '', createdAt: d.createdAt ?? '', decidedBy: nameOf(d.decidedBy), decidedAt: d.decidedAt ?? '', decisionNote: d.decisionNote ?? '', projectId: pid, projectName: project?.name ?? '' },
      comments: comments.records.map((c) => ({ id: c.id, body: c.body ?? '', author: nameOf(c.author) || 'Unknown', createdAt: c.createdAt ?? '' })),
      versions: siblings.records.map((s) => ({ id: s.id, version: s.version ?? 1, status: s.status ?? 'Draft' })).sort((a, b) => b.version - a.version),
    };
  },
});
