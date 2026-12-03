import { zite } from 'zitejs/db';
import type { AionPluginsRecordType } from 'zitejs/db';
import { first, projectData } from './aion';

export type Plugin = AionPluginsRecordType;

const KEYWORDS: Record<string, string[]> = {
  coding: ['code', 'implement', 'fix', 'bug', 'refactor', 'build', 'کد', 'پیاده', 'باگ'],
  'code-review': ['review', 'pull request', ' pr ', 'بررسی کد', 'ریویو'],
  'knowledge-graph': ['graph', 'graphify', 'knowledge', 'map the', 'گراف', 'دانش'],
  browser: ['browse', 'website', 'web page', 'scrape', 'http', 'سایت', 'وب'],
  research: ['research', 'find', 'search', 'compare', 'تحقیق', 'جستجو', 'مقایسه'],
  planning: ['plan', 'roadmap', 'milestone', 'برنامه', 'نقشه راه'],
  verification: ['test', 'verify', 'validate', 'تست', 'اعتبار'],
  documents: ['document', 'brief', 'handoff', 'report', 'سند', 'گزارش'],
};

/** Picks the capability a task needs: explicit > a plugin capability named in the text > keyword match. */
export function inferCapability(task: string, plugins: Plugin[]): string {
  const t = ` ${task.toLowerCase()} `;
  const custom = new Set(plugins.flatMap((p) => p.capabilities ?? []));
  for (const c of custom) if (t.includes(c.toLowerCase())) return c;
  let best = '', score = 0;
  for (const [cap, words] of Object.entries(KEYWORDS)) {
    const s = words.filter((w) => t.includes(w)).length;
    if (s > score) { best = cap; score = s; }
  }
  return best || 'planning';
}

export function authHeaders(p: Plugin): Record<string, string> {
  const h: Record<string, string> = { 'content-type': 'application/json' };
  const name = p.secretName?.trim();
  const key = name ? (process.env as Record<string, string | undefined>)[name] : undefined;
  if (key) h.authorization = `Bearer ${key}`;
  return h;
}

export const baseOf = (p: Plugin) => (p.baseUrl ?? '').replace(/\/+$/, '');

export async function timedFetch(url: string, init: RequestInit, seconds: number) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), seconds * 1000);
  try { return await fetch(url, { ...init, signal: ctl.signal }); } finally { clearTimeout(timer); }
}

/** Compact project memory sent with every task so a plugin (or a resumed session) continues from the latest state. */
export async function projectContext(projectId?: string) {
  if (!projectId) return null;
  const p = await zite.aionProjects.findOne({ id: projectId });
  if (!p) return null;
  const { decisions, tasks, docs } = await projectData(projectId);
  const latest = (kind: string) => docs.filter((d) => d.kind === kind).sort((a, b) => (b.version ?? 0) - (a.version ?? 0))[0];
  const approved = docs.filter((d) => d.status === 'Approved').map((d) => `${d.kind} v${d.version}`);
  return {
    project: { id: p.id, name: p.name, objective: p.objective, status: p.status, interviewStep: p.interviewStep },
    decisions: decisions.map((d) => ({ title: d.title, status: d.status, category: d.category, detail: d.detail })),
    tasks: tasks.map((t) => ({ title: t.title, team: t.team, status: t.status, dependsOn: t.dependsOn, acceptanceCriteria: t.acceptanceCriteria })),
    documents: { approved, latestHandoff: latest('HANDOFF.md')?.content ?? null },
  };
}

export async function hashKey(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const runPluginId = (r: { plugin?: string | string[] }) => first(r.plugin);
