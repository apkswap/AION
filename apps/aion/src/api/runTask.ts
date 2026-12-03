import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { requireCeo } from '../server/aion';
import { authHeaders, baseOf, hashKey, inferCapability, projectContext, timedFetchText } from '../server/gateway';

const attempt = z.object({ plugin: z.string(), status: z.string(), error: z.string(), durationMs: z.number() });

export default createEndpoint({
  description: 'Gateway: picks the right plugin for a task, enforces the data policy, falls back on failure and logs every attempt',
  inputSchema: z.object({ task: z.string().trim().min(1).max(8000), capability: z.string().trim().min(1).max(100).optional(), sensitive: z.boolean(), projectId: z.string().max(128).optional() }),
  outputSchema: z.object({ status: z.enum(['Success', 'Failed', 'No Plugin']), capability: z.string(), plugin: z.string(), output: z.string(), attempts: z.array(attempt), skillsUsed: z.array(z.string()) }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    const { records: all } = await zite.aionPlugins.findAll({ filters: { enabled: true }, sort: [{ field: 'priority', direction: 'asc' }], limit: 500 });
    const capability = input.capability || inferCapability(input.task, all);
    const allowed = all.filter((p) => !input.sensitive || p.allowsSensitiveData);
    const skills = allowed.filter((p) => p.kind === 'Skill' && (p.capabilities ?? []).includes(capability)).slice(0, 8);
    const services = allowed.filter((p) => p.kind !== 'Skill' && p.baseUrl && (p.capabilities ?? []).includes(capability));
    const project = input.projectId ? [input.projectId] : null;
    const idempotencyKey = await hashKey(`${input.projectId ?? ''}|${capability}|${input.task}|${crypto.randomUUID()}`);
    const ctx = await projectContext(input.projectId);
    const payload = {
      capability, task: input.task, sensitive: input.sensitive, idempotencyKey, projectId: input.projectId ?? null,
      context: ctx, skills: skills.map((s) => ({ name: (s.name ?? '').slice(0, 120), instructions: (s.instructions ?? '').slice(0, 8000) })),
    };
    const requestBody = JSON.stringify(payload);
    if (Buffer.byteLength(requestBody, 'utf8') > 240 * 1024) {
      throw new Error('Task context exceeds the plugin request limit. Reduce the project context or attached skills and retry.');
    }
    const attempts: z.infer<typeof attempt>[] = [];

    if (services.length === 0) {
      const why = all.some((p) => p.kind !== 'Skill' && (p.capabilities ?? []).includes(capability))
        ? 'Matching plugins exist but none may receive sensitive data.' : `No enabled HTTP plugin offers "${capability}".`;
      await zite.aionRuns.create({ record: { task: input.task, capability, sensitive: input.sensitive, status: 'No Plugin', attempt: 0, idempotencyKey, project, error: why, plugin: skills[0] ? [skills[0].id] : null,
        response: skills.length ? `Skills matched (instructions ready for a model): ${skills.map((s) => s.name).join(', ')}` : '' } });
      return { status: 'No Plugin', capability, plugin: '', output: why, attempts, skillsUsed: skills.map((s) => s.name ?? '') };
    }

    for (const [i, p] of services.entries()) {
      const t0 = Date.now();
      let status: 'Success' | 'Failed' = 'Failed', output = '', error = '';
      try {
        const { response: res, text } = await timedFetchText(
          `${baseOf(p)}/run`,
          { method: 'POST', headers: { ...authHeaders(p), 'idempotency-key': idempotencyKey }, body: JSON.stringify(payload) },
          Math.min(120, Math.max(1, p.timeoutSeconds || 60)),
          90_000,
        );
        output = text;
        let ok = res.ok;
        try { const j = JSON.parse(text) as { status?: string; output?: unknown }; if (j.status === 'failed') ok = false; if (j.output != null) output = typeof j.output === 'string' ? j.output : JSON.stringify(j.output, null, 2); } catch { /* plain text output */ }
        if (ok) status = 'Success'; else error = `HTTP ${res.status}`;
      } catch (e) {
        error = (e as Error).name === 'AbortError' ? `Timed out after ${p.timeoutSeconds || 60}s` : (e as Error).message;
      }
      const durationMs = Date.now() - t0;
      await zite.aionRuns.create({ record: { task: input.task, capability, sensitive: input.sensitive, status, attempt: i + 1, idempotencyKey, project, plugin: [p.id],
        request: JSON.stringify({ ...payload, context: ctx ? '(project context attached)' : null, skills: payload.skills.map((s) => s.name) }), response: output, error, durationMs } });
      attempts.push({ plugin: p.name ?? '', status, error, durationMs });
      await zite.aionPlugins.update({ id: p.id, record: { health: status === 'Success' || error.startsWith('HTTP') ? 'Online' : 'Offline', lastChecked: new Date().toISOString() } });
      if (status === 'Success') return { status, capability, plugin: p.name ?? '', output, attempts, skillsUsed: skills.map((s) => s.name ?? '') };
    }
    return { status: 'Failed', capability, plugin: '', output: 'Every matching plugin failed. See attempts.', attempts, skillsUsed: skills.map((s) => s.name ?? '') };
  },
});
