import { collapseSystemMessages, getCurrentTools, getSystemMessageText } from '@earendil-works/pi-ai';

export function toArcanAI(context) {
  const transcript = collapseSystemMessages(context);
  const text = content => {
    if (typeof content === 'string') return content;
    if (content.some(p => p.type !== 'text')) throw new Error('Pi integration supports text input and text tool receipts only; image/signature content is unsupported');
    return content.map(p => p.text).join('');
  };
  const messages = transcript.messages.map(m => {
    if (m.role === 'system') return { role: 'system', content: getSystemMessageText(m) };
    if (m.role === 'user') return { role: 'user', content: text(m.content) };
    if (m.role === 'toolResult') return { role: 'tool', content: text(m.content), toolCallId: m.toolCallId, toolName: m.toolName };
    if (m.role !== 'assistant') throw new Error(`Unsupported Pi transcript role: ${m.role}`);
    if (m.content.some(p => p.type === 'thinking' && p.thinkingSignature))
      throw new Error('Opaque signed reasoning handoff cannot be represented by this text integration');
    const calls = m.content.filter(p => p.type === 'toolCall');
    if (calls.some(c => c.argumentsError)) throw new Error('Malformed historical tool arguments cannot be replayed');
    return { role: 'assistant', content: m.content.filter(p => p.type === 'text').map(p => p.text).join(''),
      ...(calls.length ? { toolCalls: calls.map(c => ({ id: c.id, name: c.name, arguments: c.arguments })) } : {}) };
  });
  const tools = getCurrentTools(transcript.messages).map(t => ({ type: 'function', function: {
    name: t.name, description: t.description, parameters: t.parameters,
  } }));
  return { messages, tools };
}
