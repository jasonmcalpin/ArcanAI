import { createArcanAI } from 'arcanai';
import { ollamaPlugin } from 'arcanai/plugins/ollama';
const model = process.env.ARCANAI_MODEL;
const endpoint = process.env.ARCANAI_OLLAMA_ENDPOINT;
if (!model || !endpoint) throw new Error('Set ARCANAI_MODEL and ARCANAI_OLLAMA_ENDPOINT to an explicitly provisioned model/service');
const engine = createArcanAI('off');
engine.register({ id: 'local', plugin: ollamaPlugin({ endpoint }) });
const result = await engine.generate({ card: { schemaVersion: '1.0', id: 'operator-selected', execution: {
  plugin: '@arcanai/plugin-ollama', instance: 'local', model, options: { maxTokens: 128 },
} }, messages: [{ role: 'user', content: 'Say hello' }], timers: { totalMs: 30000, idleMs: 10000 } });
console.log(JSON.stringify(result, null, 2));
if (result.status !== 'success') process.exitCode = 1;
