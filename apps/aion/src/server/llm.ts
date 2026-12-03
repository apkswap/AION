import { zite } from 'zitejs/db';
import type { AionModelsRecordType } from 'zitejs/db';
import { timedFetch } from './gateway';

export type Role = 'Interview' | 'Planning' | 'Execution';
export type Msg = { role: 'system' | 'user' | 'assistant'; content: string };
type Source = { id?: string; name: string; url: string; model: string; key?: string };

const env = process.env as Record<string, string | undefined>;

const toSource = (m: AionModelsRecordType): Source => {
  const secretName = m.secretName?.trim();
  const key = secretName ? env[secretName] : undefined;
  if (secretName && !key) throw new Error(`Required model secret ${secretName} is not configured.`);
  return {
    id: m.id,
    name: m.name || m.model || 'Model',
    url: (m.baseUrl ?? '').trim().replace(/\/+$/, '').replace(/\/v1$/, ''),
    model: m.model?.trim() || 'qwen2.5:7b-instruct',
    key,
  };
};

/** Models allowed for a role, in priority order. Cloud models need explicit permission to receive project data. */
export async function modelsFor(role: Role): Promise<Source[]> {
  const { records } = await zite.aionModels.findAll({ sort: [{ field: 'priority', direction: 'asc' }], limit: 100 });
  const list = records
    .filter((m) => m.enabled !== false && m.baseUrl && (m.roles ?? []).includes(role))
    .filter((m) => m.location === 'Local' || (m.location === 'Cloud' && m.allowProjectData === true))
    .filter((m) => !m.secretName?.trim() || !!env[m.secretName.trim()])
    .filter((m) => !m.paid || env.AION_ALLOW_PAID_MODELS === 'true')
    .map(toSource);

  // Legacy environment routing is accepted only for an explicitly local endpoint,
  // or for a cloud endpoint with a separate affirmative data-sharing opt-in.
  const legacy = env.ZITE_AION_LLM_URL?.trim();
  if (legacy) {
    let local = false;
    try {
      const parsed = new URL(legacy);
      local = parsed.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
    } catch { /* invalid legacy URL is ignored */ }
    const cloudAllowed = env.ZITE_AION_LLM_ALLOW_PROJECT_DATA === 'true';
    const paidAllowed = env.ZITE_AION_LLM_PAID !== 'true' || env.AION_ALLOW_PAID_MODELS === 'true';
    if ((local || cloudAllowed) && paidAllowed) {
      list.push({
        name: local ? 'Local legacy model' : 'Explicitly approved cloud legacy model',
        url: legacy.replace(/\/+$/, ''),
        model: env.ZITE_AION_LLM_MODEL?.trim() || 'qwen2.5:7b-instruct',
        key: env.ZITE_AION_LLM_KEY?.trim(),
      });
    }
  }
  return list;
}

export const hasModel = async (role: Role) => (await modelsFor(role)).length > 0;

async function call(s: Source, messages: Msg[], json: boolean, seconds: number) {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (s.key) headers.authorization = `Bearer ${s.key}`;
  const res = await timedFetch(`${s.url}/v1/chat/completions`, {
    method: 'POST', headers,
    body: JSON.stringify({ model: s.model, messages, temperature: 0.2, ...(json ? { response_format: { type: 'json_object' } } : {}) }),
  }, seconds);
  if (!res.ok) throw new Error(`${res.status}: ${(await res.text()).slice(0, 160)}`);
  const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  return body.choices?.[0]?.message?.content ?? '';
}

/** Tries allowed models in priority order and records which source returned valid JSON. */
export async function chatJsonWithMeta<T>(role: Role, messages: Msg[]): Promise<{ value: T; modelName: string; modelId?: string }> {
  const sources = await modelsFor(role);
  if (!sources.length) throw new Error(`No model is assigned to ${role}`);
  const errors: string[] = [];
  for (const source of sources) {
    try {
      const raw = await call(source, messages, true, 90);
      const match = raw.match(/\{[\s\S]*\}/);
      if (!match) throw new Error('did not return JSON');
      return { value: JSON.parse(match[0]) as T, modelName: source.name, modelId: source.id };
    } catch (error) {
      errors.push(`${source.name}: ${(error as Error).name === 'AbortError' ? 'timed out' : (error as Error).message}`);
    }
  }
  throw new Error(errors.join(' · '));
}

/** Tries each allowed model in priority order until one returns valid JSON. */
export async function chatJson<T>(role: Role, messages: Msg[]): Promise<T> {
  return (await chatJsonWithMeta<T>(role, messages)).value;
}

/** Sends a tiny prompt and measures the round trip. */
export async function testModel(m: AionModelsRecordType) {
  const started = Date.now();
  if (m.paid && env.AION_ALLOW_PAID_MODELS !== 'true') {
    return { online: false, latencyMs: 0, message: 'Paid model is blocked by default. Set AION_ALLOW_PAID_MODELS=true after explicit approval.' };
  }
  try {
    const out = await call(toSource(m), [{ role: 'user', content: 'Reply with exactly: OK' }], false, 60);
    return { online: true, latencyMs: Date.now() - started, message: `Replied "${out.trim().slice(0, 40)}"` };
  } catch (e) {
    return { online: false, latencyMs: Date.now() - started, message: (e as Error).name === 'AbortError' ? 'Timed out after 60s' : (e as Error).message.slice(0, 300) };
  }
}
