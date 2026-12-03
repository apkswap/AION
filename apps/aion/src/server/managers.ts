import { z } from 'zod';
import { ZiteError } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { chatJsonWithMeta } from './llm';
import { first, projectData } from './aion';
import { hashKey, projectContext } from './gateway';

const profiles: Record<string, { name: string; mandate: string }> = {
  Executive: { name: 'Executive Manager', mandate: 'Align the work with the CEO objective, decision log, approval boundaries and measurable outcomes.' },
  Product: { name: 'Product Manager', mandate: 'Clarify user value, scope, acceptance criteria, release sequencing and product risks.' },
  Engineering: { name: 'Engineering Manager', mandate: 'Assess implementation design, dependencies, interfaces, maintainability and technical delivery.' },
  Research: { name: 'Research Manager', mandate: 'Evaluate evidence, compare options, distinguish verified facts from hypotheses and identify unknowns.' },
  Security: { name: 'Security Manager', mandate: 'Review threat boundaries, data sensitivity, secrets, permissions, abuse cases and mitigations.' },
  Operations: { name: 'Operations Manager', mandate: 'Assess deployment, observability, recovery, cost, reliability and operational readiness.' },
  Quality: { name: 'Quality Manager', mandate: 'Turn acceptance criteria into testable checks, edge cases, regression coverage and release gates.' },
};

const reportSchema = z.object({
  summary: z.string().min(1).max(4000),
  deliverables: z.array(z.string().max(1200)).max(12),
  evidence: z.array(z.string().max(1200)).max(12),
  risks: z.array(z.string().max(1200)).max(12),
  blockers: z.array(z.string().max(1200)).max(12),
  nextSteps: z.array(z.string().max(1200)).max(12),
  recommendedDispatches: z.array(z.object({ capability: z.string().min(1).max(100), task: z.string().min(1).max(4000), rationale: z.string().max(1000) })).max(3),
  acceptanceMet: z.boolean(),
});

export type ManagerReport = z.infer<typeof reportSchema>;

export async function runSpecialistManager(projectId: string, taskId: string) {
  const started = Date.now();
  const task = await zite.aionPlanTasks.findOne({ id: taskId });
  if (!task || first(task.project) !== projectId) {
    throw new ZiteError({ code: 'NOT_FOUND', message: 'Task not found in project', userFacingMessage: 'Task not found in this project.' });
  }
  const project = await zite.aionProjects.findOne({ id: projectId });
  if (!project) throw new ZiteError({ code: 'NOT_FOUND', message: 'Project not found', userFacingMessage: 'Project not found.' });

  const data = await projectData(projectId);
  const dependency = task.dependsOn?.trim();
  if (dependency) {
    const required = data.tasks.find((candidate) => candidate.title === dependency);
    if (!required || required.status !== 'Done') {
      throw new ZiteError({
        code: 'BAD_REQUEST',
        message: `Dependency is not complete: ${dependency}`,
        userFacingMessage: `Complete the prerequisite task first: ${dependency}`,
      });
    }
  }

  const team = task.team ?? 'Operations';
  const profile = profiles[team] ?? profiles.Operations;
  const context = await projectContext(projectId);
  const { records: plugins } = await zite.aionPlugins.findAll({ filters: { enabled: true }, limit: 500 });
  const availableTools = plugins
    .filter((plugin) => plugin.kind !== 'Skill' && !!plugin.baseUrl && plugin.allowsSensitiveData === true)
    .flatMap((plugin) => (plugin.capabilities ?? []).map((capability) => ({
      capability,
      plugin: (plugin.name ?? '').slice(0, 120),
      description: (plugin.description ?? '').slice(0, 500),
    })))
    .slice(0, 40);
  const availableCapabilities = [...new Set(availableTools.map((tool) => tool.capability))];
  const request = {
    project: { name: project.name ?? '', objective: project.objective ?? '', status: project.status ?? '' },
    team,
    manager: profile.name,
    mandate: profile.mandate,
    task: {
      title: task.title ?? '',
      acceptanceCriteria: task.acceptanceCriteria ?? '',
      dependsOn: dependency ?? '',
      status: task.status ?? 'Todo',
    },
    projectContext: context,
    availableCapabilities,
    availableTools,
  };
  const idempotencyKey = await hashKey(`${projectId}|${taskId}|${crypto.randomUUID()}`);
  let modelName = '';
  let modelId = '';
  try {
    const result = await chatJsonWithMeta<ManagerReport>('Execution', [
      {
        role: 'system',
        content: `You are ${profile.name}, a specialist manager inside AION. Your mandate: ${profile.mandate}

Analyze the assigned task using only the supplied project data. Do not invent facts, files, tests, deployments, tool results or completed work. You do not have tools in this step and must not claim to have changed anything. Separate observed evidence from recommendations. If the acceptance criteria cannot be verified from the supplied evidence, set acceptanceMet=false. Return ONLY JSON with this exact shape:
{"summary":"...", "deliverables":["..."], "evidence":["..."], "risks":["..."], "blockers":["..."], "nextSteps":["..."], "recommendedDispatches":[{"capability":"one exact value from availableCapabilities","task":"...","rationale":"..."}], "acceptanceMet":false}
Only recommend a dispatch when a matching capability exists in availableCapabilities. Recommend at most three. These are proposals only; AION will wait for a separate CEO click before dispatching any tool. If no suitable tool exists, return an empty recommendedDispatches array. Use concise, actionable content in the same language as the task/project context. If there is not enough evidence, say so plainly.`,
      },
      { role: 'user', content: JSON.stringify(request) },
    ]);
    modelName = result.modelName;
    modelId = result.modelId ?? '';
    const parsedReport = reportSchema.parse(result.value);
    // This manager step does not run tools or tests, so it cannot certify task completion.
    const report: ManagerReport = {
      ...parsedReport,
      // Never show a proposed dispatch unless a matching sensitive-approved plugin exists.
      recommendedDispatches: parsedReport.recommendedDispatches
        .filter((action) => availableCapabilities.includes(action.capability))
        .slice(0, 3),
      // This analysis does not execute tools or tests, so it cannot certify task completion.
      acceptanceMet: false,
      risks: parsedReport.acceptanceMet
        ? [...parsedReport.risks, 'Acceptance was not certified: this manager analysis did not execute verification tools.'].slice(0, 12)
        : parsedReport.risks,
    };
    const run = await zite.aionRuns.create({
      record: {
        task: task.title ?? '',
        capability: 'manager-execution',
        status: 'Analyzed',
        attempt: 1,
        sensitive: true,
        idempotencyKey,
        request: JSON.stringify({ ...request, modelName, modelId, promptVersion: 'manager-v1' }),
        response: JSON.stringify(report),
        error: '',
        durationMs: Date.now() - started,
        project: [projectId],
        plugin: null,
      },
    });
    return { runId: run.id, managerName: profile.name, team, modelName, modelId, report };
  } catch (error) {
    await zite.aionRuns.create({
      record: {
        task: task.title ?? '',
        capability: 'manager-execution',
        status: 'Failed',
        attempt: 1,
        sensitive: true,
        idempotencyKey,
        request: JSON.stringify({ ...request, modelName, modelId, promptVersion: 'manager-v1' }),
        response: '',
        error: (error as Error).message.slice(0, 4000),
        durationMs: Date.now() - started,
        project: [projectId],
        plugin: null,
      },
    });
    throw error;
  }
}
