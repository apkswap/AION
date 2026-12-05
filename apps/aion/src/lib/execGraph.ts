import type { ListExecutionsOutputType } from '../local/client';

export type Exec = ListExecutionsOutputType['executions'][0];
export type Attempt = Exec['attempts'][0];
export type NodeState = 'Completed' | 'Failed' | 'Skipped' | 'Idle';
export type GNode = {
  id: string; kind: 'request' | 'router' | 'tool' | 'check' | 'result';
  title: string; subtitle: string; state: NodeState; durationMs?: number; attempt?: Attempt;
  inputs: string; outputs: string; error?: string;
};
export type GEdge = { id: string; source: string; target: string; label?: string; state: NodeState };
export type GEvent = { at: string; label: string; detail: string; nodeId: string; state: NodeState };

const ms = (a: string, d: number) => new Date(new Date(a).getTime() - d).toISOString();

/** Turns one recorded execution into graph nodes, edges and timeline events. Nothing is inferred beyond the stored run rows. */
export function buildGraph(e: Exec) {
  const nodes: GNode[] = [];
  const edges: GEdge[] = [];
  const events: GEvent[] = [];
  const tools = e.attempts.filter((a) => a.status !== 'No Plugin');
  const noPlugin = e.attempts.find((a) => a.status === 'No Plugin');
  const success = tools.find((a) => a.status === 'Success');

  nodes.push({ id: 'request', kind: 'request', title: 'User request', subtitle: e.project || 'No project', state: 'Completed', inputs: e.task, outputs: `Task dispatched${e.sensitive ? ' · marked sensitive' : ''}` });
  events.push({ at: e.startedAt, label: 'Task received', detail: e.task, nodeId: 'request', state: 'Completed' });

  nodes.push({ id: 'router', kind: 'router', title: 'Gateway router', subtitle: `capability: ${e.capability}`, state: noPlugin ? 'Failed' : 'Completed',
    inputs: `Task + ${e.sensitive ? 'sensitive policy (approved tools only)' : 'standard policy'}`,
    outputs: noPlugin ? noPlugin.error : `${tools.length} tool${tools.length === 1 ? '' : 's'} tried in priority order`, error: noPlugin?.error });
  edges.push({ id: 'e-req-router', source: 'request', target: 'router', state: 'Completed' });
  events.push({ at: e.startedAt, label: 'Capability resolved', detail: `${e.capability}${e.sensitive ? ' · sensitive' : ''}`, nodeId: 'router', state: 'Completed' });

  let prev = 'router';
  tools.forEach((a, i) => {
    const id = `tool-${a.runId}`;
    const state: NodeState = a.status === 'Success' ? 'Completed' : 'Failed';
    nodes.push({ id, kind: 'tool', title: a.plugin || 'Plugin', subtitle: `Attempt ${a.attempt || i + 1} · POST /run`, state, durationMs: a.durationMs, attempt: a,
      inputs: a.request ? 'Task payload + project context' : '—', outputs: a.response ? `${a.response.length.toLocaleString()} chars returned` : '—', error: a.error || undefined });
    edges.push({ id: `e-${prev}-${id}`, source: prev, target: id, label: i === 0 ? 'dispatch' : 'fallback', state: 'Completed' });
    events.push({ at: ms(a.createdAt, a.durationMs), label: 'Tool invoked', detail: a.plugin, nodeId: id, state: 'Completed' });
    events.push({ at: a.createdAt, label: state === 'Completed' ? 'Tool completed' : 'Tool failed', detail: a.error || `${a.durationMs} ms`, nodeId: id, state });
    prev = id;
  });

  if (tools.length) {
    nodes.push({ id: 'check', kind: 'check', title: 'Response check', subtitle: 'HTTP OK and status ≠ failed', state: success ? 'Completed' : 'Failed',
      inputs: 'Tool response', outputs: success ? `Accepted from ${success.plugin}` : 'No attempt passed' });
    edges.push({ id: 'e-check', source: success ? `tool-${success.runId}` : prev, target: 'check', state: success ? 'Completed' : 'Failed' });
    events.push({ at: e.endedAt, label: 'Validation completed', detail: success ? 'Passed' : 'Every attempt failed', nodeId: 'check', state: success ? 'Completed' : 'Failed' });
  }

  const resultState: NodeState = e.status === 'Success' ? 'Completed' : 'Failed';
  nodes.push({ id: 'result', kind: 'result', title: 'Final result', subtitle: e.status, state: resultState,
    inputs: success ? success.plugin : '—', outputs: success ? success.response.slice(0, 280) : noPlugin?.error || 'No output', error: resultState === 'Failed' ? (noPlugin?.error || 'Every matching tool failed') : undefined });
  edges.push({ id: 'e-result', source: tools.length ? 'check' : 'router', target: 'result', state: resultState });
  events.push({ at: e.endedAt, label: 'Execution finished', detail: e.status, nodeId: 'result', state: resultState });

  return { nodes, edges, events: events.sort((a, b) => a.at.localeCompare(b.at)) };
}

export function reportMd(e: Exec) {
  const lines = [`# AION execution report`, '', `- Task: ${e.task}`, `- Capability: ${e.capability}`, `- Sensitive: ${e.sensitive ? 'yes' : 'no'}`,
    `- Project: ${e.project || '—'}`, `- Status: ${e.status}`, `- Started: ${e.startedAt}`, `- Finished: ${e.endedAt}`, `- Tool time: ${e.totalMs} ms`, '', '## Attempts'];
  e.attempts.forEach((a) => lines.push('', `### ${a.plugin || '—'} · attempt ${a.attempt} · ${a.status}`, `- Duration: ${a.durationMs} ms`, `- Recorded: ${a.createdAt}`,
    a.error ? `- Error: ${a.error}` : '', '', '```', a.response.slice(0, 4000) || '(no output)', '```'));
  return lines.filter((l) => l !== undefined).join('\n');
}
