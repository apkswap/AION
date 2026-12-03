import { z } from 'zod';
import { createEndpoint, ZiteError } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { QUESTIONS, generateDocs, requireCeo } from '../server/aion';
import { hasModel } from '../server/llm';
import { MAX_TURNS, interviewTurn, proposeTasks } from '../server/interview';

const say = (projectId: string, content: string) => zite.aionMessages.create({ record: { project: [projectId], role: 'MASTER AI', content } });

export default createEndpoint({
  description: 'Records the CEO answer and has MASTER AI ask the next discovery question',
  inputSchema: z.object({ projectId: z.string(), content: z.string().min(1) }),
  outputSchema: z.object({ finished: z.boolean() }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    const p = await zite.aionProjects.findOne({ id: input.projectId });
    if (!p) throw new ZiteError({ code: 'NOT_FOUND', message: 'Not found', userFacingMessage: 'Project not found.' });
    const step = p.interviewStep ?? 0;
    const text = input.content.trim();
    await zite.aionMessages.create({ record: { project: [p.id], role: 'CEO', content: text } });

    const ai = await hasModel('Interview');
    if (p.status !== 'Discovery' || step >= (ai ? MAX_TURNS : QUESTIONS.length)) {
      await zite.aionDecisions.create({ record: { project: [p.id], title: text.slice(0, 80), status: 'Proposed', category: 'CEO note', detail: text } });
      await say(p.id, 'Logged as a Proposed decision. Use **Regenerate documents** to include it in a new version.');
      return { finished: true };
    }

    if (ai) {
      let turn;
      try { turn = await interviewTurn(p.id, step); } catch (e) {
        console.error(e);
        await say(p.id, `I couldn't reach the AI model (${(e as Error).message.slice(0, 120)}). Your answer is saved — send **continue** to retry.`);
        return { finished: false };
      }
      const decisions = (turn.decisions ?? []).filter((d) => d.title);
      if (decisions.length) await zite.aionDecisions.bulkCreate({
        records: decisions.slice(0, 20).map((d) => ({ project: [p.id], title: d.title.slice(0, 120), category: d.category || 'General', status: ['Confirmed', 'Assumed', 'Open', 'Proposed'].includes(d.status) ? d.status : 'Proposed', detail: d.detail ?? '' })),
      });
      const next = step + 1;
      const objective = turn.objective?.trim() || (step === 0 ? text : undefined);
      await zite.aionProjects.update({ id: p.id, record: { interviewStep: next, ...(objective ? { objective } : {}) } });
      const logged = decisions.length ? `Logged ${decisions.length} decision${decisions.length > 1 ? 's' : ''}.` : 'Noted.';
      if (!turn.done && next < MAX_TURNS && turn.nextQuestion) {
        await say(p.id, `${logged}\n\n**Question ${next + 1}** — ${turn.nextQuestion}`);
        return { finished: false };
      }
      await zite.aionProjects.update({ id: p.id, record: { status: 'Planning' } });
      const existing = await zite.aionPlanTasks.findAll({ filters: { project: p.id }, limit: 1 });
      if (existing.records.length === 0) {
        try {
          const tasks = await proposeTasks(p.id, objective ?? p.objective ?? '');
          if (tasks.length) await zite.aionPlanTasks.bulkCreate({ records: tasks.map((t, i) => ({ project: [p.id], title: t.title, team: t.team, acceptanceCriteria: t.acceptanceCriteria, dependsOn: t.dependsOn ?? '', status: 'Todo', order: i + 1 })) });
        } catch (e) { console.error(e); }
      }
      await generateDocs(p.id);
      await say(p.id, `${logged}\n\nDiscovery complete. I drafted the **Project Brief**, **HANDOFF.md** and a **Task Plan** from your answers — open the Documents tab to review, comment and approve.`);
      return { finished: true };
    }

    const q = QUESTIONS[step];
    const skipped = /^skip$/i.test(text);
    await zite.aionDecisions.create({ record: { project: [p.id], title: q.title, category: q.category, status: skipped ? 'Open' : 'Confirmed', detail: skipped ? '' : text } });
    const next = step + 1;
    await zite.aionProjects.update({ id: p.id, record: { interviewStep: next, ...(step === 0 && !skipped ? { objective: text } : {}) } });
    if (next < QUESTIONS.length) {
      await say(p.id, `${skipped ? 'Marked as **Open**.' : 'Logged as **Confirmed**.'}\n\n**Question ${next + 1} of ${QUESTIONS.length}** — ${QUESTIONS[next].ask}`);
      return { finished: false };
    }
    await zite.aionProjects.update({ id: p.id, record: { status: 'Planning' } });
    await generateDocs(p.id);
    await say(p.id, 'Discovery complete. I drafted the **Project Brief**, **HANDOFF.md** and **Task Plan** — open the Documents tab to review, comment and approve. You can keep sending notes; each is logged as a Proposed decision.');
    return { finished: true };
  },
});
