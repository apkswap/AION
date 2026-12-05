import { z } from 'zod';
import { createEndpoint, AionError } from '../local/endpoint';
import { db } from '../local/db';
import { requireCeo } from '../server/aion';

const MAX_SKILL_BYTES = 90_000;
const FETCH_TIMEOUT_MS = 15_000;
const ALLOWED_HOSTS = new Set(['raw.githubusercontent.com']);

const toRaw = (value: string) =>
  value.replace(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\//, 'https://raw.githubusercontent.com/$1/$2/');

function skillUrl(value: string): URL {
  let url: URL;
  try { url = new URL(toRaw(value)); }
  catch { throw new AionError({ code: 'BAD_REQUEST', message: 'invalid URL', userFacingMessage: 'Use a direct HTTPS GitHub raw file URL.' }); }
  if (
    url.protocol !== 'https:' ||
    !ALLOWED_HOSTS.has(url.hostname.toLowerCase()) ||
    url.username || url.password || url.port || url.search || url.hash
  ) {
    throw new AionError({ code: 'BAD_REQUEST', message: 'URL not allowed', userFacingMessage: 'Skills can only be imported from a direct HTTPS raw.githubusercontent.com file URL.' });
  }
  return url;
}

async function readSkillText(response: Response): Promise<string> {
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > MAX_SKILL_BYTES) {
    throw new AionError({ code: 'BAD_REQUEST', message: 'skill too large', userFacingMessage: 'The skill file must be 90 KB or smaller.' });
  }
  const type = (response.headers.get('content-type') ?? '').toLowerCase();
  if (type && !type.startsWith('text/') && !type.includes('application/octet-stream')) {
    throw new AionError({ code: 'BAD_REQUEST', message: 'not a text file', userFacingMessage: 'The URL must point to a text-based SKILL.md file.' });
  }
  if (!response.body) throw new AionError({ code: 'BAD_REQUEST', message: 'empty response', userFacingMessage: 'The skill file was empty.' });

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_SKILL_BYTES) {
        await reader.cancel();
        throw new AionError({ code: 'BAD_REQUEST', message: 'skill too large', userFacingMessage: 'The skill file must be 90 KB or smaller.' });
      }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

export default createEndpoint({
  description: 'Imports an untrusted skill text file from GitHub raw into the plugin library; imported skills are disabled and cannot receive sensitive data until reviewed',
  inputSchema: z.object({
    url: z.string().url(),
    name: z.string().trim().min(1).max(100).optional(),
    capabilities: z.array(z.string().trim().min(1).max(80)).min(1).max(32),
  }),
  outputSchema: z.object({ id: z.string(), name: z.string() }),
  execute: async ({ input, context }) => {
    await requireCeo(context.user);
    const url = skillUrl(input.url);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    let text: string;
    try {
      const response = await fetch(url, { signal: controller.signal, redirect: 'error' });
      if (!response.ok) {
        throw new AionError({
          code: 'BAD_REQUEST',
          message: `fetch ${response.status}`,
          userFacingMessage: `Could not download that file (HTTP ${response.status}). Use a direct link to a public SKILL.md file.`,
        });
      }
      text = await readSkillText(response);
    } catch (error) {
      if (error instanceof AionError) throw error;
      const timedOut = (error as Error).name === 'AbortError';
      throw new AionError({
        code: 'BAD_REQUEST',
        message: timedOut ? 'skill fetch timed out' : (error as Error).message,
        userFacingMessage: timedOut ? 'Skill download timed out after 15 seconds.' : 'Could not safely download that skill file.',
      });
    } finally {
      clearTimeout(timer);
    }

    const fm = text.match(/^---\s*\n([\s\S]*?)\n---/);
    const meta = (key: string) => fm?.[1].match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1].trim().replace(/^["']|["']$/g, '');
    const name = input.name?.trim() || meta('name') || url.pathname.split('/').pop()?.replace(/\.md$/i, '') || 'Imported skill';
    const p = await db.aionPlugins.create({ record: {
      name,
      kind: 'Skill',
      description: meta('description') ?? '',
      capabilities: input.capabilities,
      instructions: text,
      sourceUrl: input.url,
      allowsSensitiveData: false,
      enabled: false,
      priority: 10,
      health: 'Unknown',
      lastChecked: '',
    } });
    return { id: p.id, name };
  },
});
