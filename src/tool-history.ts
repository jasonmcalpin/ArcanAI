import { validateProviderOptions } from './cards.js';
import { ProviderError } from './errors.js';
import type { Message } from './types.js';

/** Protocol-independent native call/receipt association. Does not authorize or execute tools. */
export function validateToolHistory(messages: readonly Message[]): void {
  const pending=new Map<string,string>(), used=new Set<string>();
  const id=(value: unknown):value is string=>typeof value==='string'&&value.length>0&&value.length<=256&&value===value.trim()&&!/[\x00-\x1f\x7f]/.test(value);
  const invalid=():never=>{throw new ProviderError('INVALID_TOOL_HISTORY','Native tool history requires unique call IDs and associated receipts in conversation order');};
  for(const message of messages) {
    if(message.role==='tool') {
      if(!id(message.toolCallId)||!pending.has(message.toolCallId)||
        (message.toolName!==undefined&&pending.get(message.toolCallId)!==message.toolName)) invalid();
      pending.delete(message.toolCallId!);continue;
    }
    if(pending.size||message.toolCallId!==undefined||message.toolName!==undefined) invalid();
    if(message.toolCalls!==undefined&&message.role!=='assistant') invalid();
    for(const call of message.toolCalls??[]) {
      if(!call||!id(call.id)||used.has(call.id)||typeof call.name!=='string'||!call.name.trim()||
        !call.arguments||typeof call.arguments!=='object'||Array.isArray(call.arguments))invalid();
      try{validateProviderOptions(call.arguments,'native history arguments');}catch{invalid();}
      used.add(call.id);pending.set(call.id,call.name);
    }
  }
  if(pending.size)invalid();
}
