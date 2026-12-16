import { ArcanAI } from 'arcanai';
import { openAICompatiblePlugin } from 'arcanai/plugins/openai-compatible';
import { ollamaPlugin } from 'arcanai/plugins/ollama';
export function registerRuntime(config, env = process.env, fetcher = fetch) {
  const sdk = new ArcanAI();
  const instances = new Map();
  for (const item of config.instances) {
    const key = item.apiKeyEnv ? env[item.apiKeyEnv] : undefined;
    if (item.apiKeyEnv && !key) throw new Error(`Required provider credential environment variable is unavailable: ${item.apiKeyEnv}`);
    const headers = key ? { Authorization: `Bearer ${key}` } : {};
    const transport = { fetch: fetcher, ...(key ? { apiKey: key } : {}), headers };
    const plugin = item.plugin === 'ollama' ? ollamaPlugin({ endpoint: item.endpoint, ...transport })
      : openAICompatiblePlugin({ baseUrl: item.endpoint, ...transport });
    sdk.register({ id: item.id, plugin, capabilityEvidence: item.capabilityEvidence, limits: item.limits });
    instances.set(item.id, { ...item, headers });
  }
  return { sdk, instances };
}
export async function observeAvailability(instance, model, { signal, timeoutMs, fetcher = fetch }) {
  const controller = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, controller]) : controller;
  try {
    const url = instance.plugin === 'ollama' ? new URL('/api/tags', instance.endpoint)
      : new URL('models', instance.endpoint.endsWith('/') ? instance.endpoint : instance.endpoint + '/');
    const response = await fetcher(url, { headers: instance.headers, signal: combined, redirect: 'error' });
    if (!response.ok) return { status: response.status === 401 || response.status === 403 ? 'denied' : 'unknown', reason: `Model inventory HTTP ${response.status}` };
    const body = await response.json();
    const list = instance.plugin === 'ollama' ? body.models : body.data;
    if (!Array.isArray(list) || list.some(m => typeof (instance.plugin === 'ollama' ? m.name : m.id) !== 'string'))
      return { status: 'unknown', reason: 'Malformed model inventory' };
    return list.some(m => (instance.plugin === 'ollama' ? m.name : m.id) === model)
      ? { status: 'available', reason: 'Model ID advertised by explicit endpoint; not a readiness or artifact attestation' }
      : { status: 'unavailable', reason: 'Model absent from successful endpoint inventory' };
  } catch (cause) {
    if (signal?.aborted) throw cause;
    return { status: 'unknown', reason: controller.aborted ? 'Model inventory timed out' : 'Model inventory query failed',
      cause: { name: cause?.name ?? 'UnknownError', code: cause?.code ?? null, message: String(cause?.message ?? cause).slice(0,512), inner: cause?.cause ? { name: cause.cause.name ?? null, code: cause.cause.code ?? null, message: String(cause.cause.message ?? cause.cause).slice(0,512) } : null } };
  }
}
