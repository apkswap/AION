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
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  const name = p.secretName?.trim();
  const key = name ? (process.env as Record<string, string | undefined>)[name] : undefined;
  if (name && !key) throw new Error(`Required plugin secret ${name} is not configured.`);
  if (key) headers.authorization = `Bearer ${key}`;
  return headers;
}

export const baseOf = (p: Plugin) => {
  let url: URL;
  try { url = new URL((p.baseUrl ?? '').trim()); }
  catch { throw new Error('Plugin base URL is invalid.'); }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
    url.username || url.password || url.search || url.hash
  ) throw new Error('Plugin URLs must use HTTPS; HTTP is allowed only for loopback services.');
  return url.origin + url.pathname.replace(/\\/+$/, '');
};

export async function timedFetchText(url: string, init: RequestInit, seconds: number, maxBytes = 90_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), seconds * 1000);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, redirect: 'error' });
    if (!response.body) return { response, text: '' };
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let total = 0;
    let text = '';
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel();
          throw new Error(`Plugin response exceeded the ${maxBytes}-byte limit.`);
        }
        text += decoder.decode(value, { stream: true });
      }
      return { response, text: text + decoder.decode() };
    } finally {
      reader.releaseLock();
    }
  } finally {
    clearTimeout(timer);
  }
}

export async function timedFetch(url: string, init: RequestInit, seconds: number) {
  const { response, text } = await timedFetchText(url, init, seconds, 2 * 1024 * 1024);
  return new Response(text, { status: response.status, statusText: response.statusText, headers: response.headers });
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
    project: {
      id: p.id,
      name: (p.name ?? '').slice(0, 160),
      objective: (p.objective ?? '').slice(0, 4000),
      status: p.status,
      interviewStep: p.interviewStep,
    },
    decisions: decisions.slice(-30).map((d) => ({
      title: (d.title ?? '').slice(0, 160),
      status: d.status,
      category: (d.category ?? '').slice(0, 80),
      detail: (d.detail ?? '').slice(0, 800),
    })),
    tasks: tasks.slice(-30).map((t) => ({
      title: (t.title ?? '').slice(0, 160),
      team: (t.team ?? '').slice(0, 80),
      status: t.status,
      dependsOn: (t.dependsOn ?? '').slice(0, 160),
      acceptanceCriteria: (t.acceptanceCriteria ?? '').slice(0, 800),
    })),
    documents: { approved: approved.slice(-30), latestHandoff: (latest('HANDOFF.md')?.content ?? '').slice(0, 16_000) || null },
  };
}

export async function hashKey(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const runPluginId = (r: { plugin?: string | string[] }) => first(r.plugin);
