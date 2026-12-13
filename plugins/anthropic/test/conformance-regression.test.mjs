import test from 'node:test';
import assert from 'node:assert/strict';
import { createArcanAI } from '../../../dist/src/index.js';
import { anthropicMessagesPlugin } from '../dist/index.js';
const card={schemaVersion:'1.0',id:'fixture',execution:{plugin:'@arcanai/plugin-anthropic',instance:'fixture',model:'fixture',options:{maxTokens:32}}};
test('current Anthropic version rejects removed sampling controls without dispatch',async()=>{
 let called=false;const a=createArcanAI('off');a.register({id:'fixture',plugin:anthropicMessagesPlugin({apiKey:'key',fetch:async()=>{called=true;return new Response('');}})});
 const r=await a.generate({card,messages:[],options:{temperature:0}});assert.notEqual(r.status,'success');assert.equal(called,false);
});
test('Anthropic batches receipts in one user block, omits empty assistant text, rejects orphan receipts',async()=>{
 let body;const a=createArcanAI('off');a.register({id:'fixture',plugin:anthropicMessagesPlugin({apiKey:'key',fetch:async(_,init)=>{body=JSON.parse(init.body);return new Response('data: {"type":"message_stop"}\n\n');}})});
 const r=await a.generate({card,messages:[{role:'user',content:'inspect'},
 {role:'assistant',content:'',toolCalls:[{id:'a',name:'read',arguments:{}},{id:'b',name:'read',arguments:{}}]},
 {role:'tool',content:'ok',toolCallId:'a'},{role:'tool',content:'denied',toolCallId:'b'}]});
 assert.equal(r.status,'success');assert.equal(body.messages[1].content.length,2);assert.equal(body.messages[2].content.length,2);
 assert.equal((await a.generate({card,messages:[{role:'tool',content:'x',toolCallId:'orphan'}]})).error?.code,'INVALID_TOOL_HISTORY');
});
test('Anthropic explicitly rejects reasoning tool continuation without signature state',async()=>{
 let called=false;const a=createArcanAI('off');a.register({id:'fixture',plugin:anthropicMessagesPlugin({apiKey:'key',fetch:async()=>{called=true;return new Response('');}})});
 const r=await a.generate({card,messages:[{role:'assistant',content:'',toolCalls:[{id:'a',name:'read',arguments:{}}]},{role:'tool',toolCallId:'a',content:'ok'}],providerOptions:{thinking:{type:'enabled',budget_tokens:16}}});
 assert.equal(r.error?.code,'UNSUPPORTED_CAPABILITY');assert.equal(called,false);
});
