import { zite } from 'zitejs/db';
import { QUESTIONS } from './aion';
import { chatJson, hasModel, Msg } from './llm';

export const MAX_TURNS = 14;
export const interviewTotal = async () => ((await hasModel('Interview')) ? MAX_TURNS : QUESTIONS.length);

type AiDecision = { title: string; category: string; status: 'Confirmed' | 'Assumed' | 'Open' | 'Proposed'; detail: string };
type Turn = { objective?: string; decisions?: AiDecision[]; done?: boolean; nextQuestion?: string };
type AiTask = { title: string; team: string; acceptanceCriteria: string; dependsOn?: string };

const AREAS = QUESTIONS.map((q) => `- ${q.category}: ${q.ask}`).join('\n');

const SYSTEM = `You are MASTER AI, running a discovery interview with the CEO so a complete HANDOFF.md can be written for an engineering team.
Coverage checklist (adapt order and wording to the project; skip what is already answered; dig deeper where answers are vague, risky or contradictory):
${AREAS}
Rules:
- Ask exactly ONE clear, specific question per turn, tailored to what the CEO already said. Offer 2-4 concrete options when it helps.
- From the CEO's latest answer, extract decisions. status "Confirmed" = the CEO stated it; "Assumed" = you inferred it (say so in detail); "Open" = the CEO skipped, said "skip", or doesn't know. Never invent facts.
- Do not re-log decisions that are already in the log unless the CEO changed them.
- Set done=true only when every checklist area is Confirmed, Assumed or Open and nothing essential is unclear.
- Reply in the same language the CEO writes in.
Return ONLY JSON: {"objective": string|null (one-sentence objective, only if it became clearer), "decisions": [{"title","category","status","detail"}], "done": boolean, "nextQuestion": string|null}`;

export async function interviewTurn(projectId: string, turn: number) {
  const [msgs, decs] = await Promise.all([
    zite.aionMessages.findAll({ filters: { project: projectId }, sort: [{ field: 'createdAt', direction: 'asc' }], limit: 200 }),
    zite.aionDecisions.findAll({ filters: { project: projectId }, limit: 300 }),
  ]);
  const log = decs.records.map((d) => `- [${d.status}] ${d.category}: ${d.title} — ${d.detail || ''}`).join('\n') || '(empty)';
  const transcript: Msg[] = msgs.records.slice(-40).map((m) => ({ role: m.role === 'CEO' ? 'user' : 'assistant', content: m.content ?? '' }));
  const forceEnd = turn + 1 >= MAX_TURNS;
  return chatJson<Turn>('Interview', [
    { role: 'system', content: `${SYSTEM}\n\nCurrent decision log:\n${log}\n\nThis is answer ${turn + 1} of at most ${MAX_TURNS}.${forceEnd ? ' This is the last turn: set done=true and mark anything unresolved as Open.' : ''}` },
    ...transcript,
  ]);
}

export async function proposeTasks(projectId: string, objective: string) {
  const decs = await zite.aionDecisions.findAll({ filters: { project: projectId }, limit: 300 });
  const log = decs.records.map((d) => `- [${d.status}] ${d.category}: ${d.title} — ${d.detail || ''}`).join('\n');
  const r = await chatJson<{ tasks?: AiTask[] }>('Planning', [
    { role: 'system', content: 'You are MASTER AI. From the objective and decision log, produce a phased task plan in dependency order (5-12 tasks). The first task is always the CEO approving the Project Brief and HANDOFF.md. Each task: title, team (Executive, Engineering, Research, Security, Operations, Quality or Product), measurable acceptanceCriteria, dependsOn (exact title of an earlier task or ""). Only plan work supported by the log; open decisions become tasks to resolve them. Same language as the log. Return ONLY JSON {"tasks":[...]}.' },
    { role: 'user', content: `Objective: ${objective || '—'}\n\nDecision log:\n${log}` },
  ]);
  return (r.tasks ?? []).filter((t) => t.title).slice(0, 15);
}
