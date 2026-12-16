import { createServer } from 'node:http';
// Deterministic protocol demonstration, not a model or benchmark campaign.
const server = createServer(async (req, res) => {
  if (req.url === '/v1/models') {
    res.setHeader('content-type', 'application/json');res.end(JSON.stringify({ data: [{ id: 'fixture' }] }));return;
  }
  if (req.url !== '/v1/chat/completions') { res.writeHead(404);res.end();return; }
  let body = '';for await (const chunk of req) body += chunk;
  try { JSON.parse(body); } catch { res.writeHead(400);res.end('Malformed JSON');return; }
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'ArcanAI integration connected. This is a protocol fixture, not a model response.' }, finish_reason: null }] }) + '\n\n');
  res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12, prompt_tokens_details: { cached_tokens: 0 } } }) + '\n\n');
  res.end('data: [DONE]\n\n');
});
server.listen(9555, '127.0.0.1', () => console.log('Synthetic Pi/ArcanAI protocol fixture: http://127.0.0.1:9555/v1/'));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {server.closeAllConnections();server.close();});
