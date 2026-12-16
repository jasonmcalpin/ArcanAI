import { createArcanAI, parseModelCard } from 'arcanai';
// Deterministic adapter fixture. No model download, service or credential required.
const engine = createArcanAI('off');
engine.register({ id: 'example', plugin: {
  id: 'example/deterministic',
  async execute() { return { text: 'hello world', outputStatus: 'complete', finishReason: 'stop' }; },
} });
const card = parseModelCard({ schemaVersion: '1.0', id: 'example', execution: {
  plugin: 'example/deterministic', instance: 'example', model: 'fixture', options: { maxTokens: 32 },
} });
const result = await engine.generate({ card, messages: [{ role: 'user', content: 'Hello' }] });
if (result.status !== 'success') throw new Error(JSON.stringify(result.error));
if (result.text !== 'hello world' || result.outputStatus !== 'complete') throw new Error('Unexpected example response');
console.log(JSON.stringify({ status: result.status, text: result.text, usage: result.usage ?? null }, null, 2));
