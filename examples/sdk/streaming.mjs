import { createArcanAI } from 'arcanai';
const engine = createArcanAI('off');
engine.register({ id: 'example', plugin: { id: 'example/stream', async *stream() {
  yield { type: 'text-delta', text: 'hello ' };
  yield { type: 'text-delta', text: 'world' };
  yield { type: 'completed', outputStatus: 'complete', finishReason: 'stop' };
} } });
let terminal;
for await (const event of engine.stream({ card: { schemaVersion: '1.0', id: 'example', execution: {
  plugin: 'example/stream', instance: 'example', model: 'fixture',
} }, messages: [{ role: 'user', content: 'Hello' }] })) {
  if (event.type === 'text-delta') process.stdout.write(event.text);
  if (event.type === 'completed' || event.type === 'failed') terminal = event.result;
}
if (terminal?.status !== 'success' || terminal.text !== 'hello world') throw new Error('Streaming example failed');
console.log('\n' + terminal.status);
