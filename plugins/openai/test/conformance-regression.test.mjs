import test from 'node:test';
import assert from 'node:assert/strict';
import { createArcanAI } from '../../../dist/src/index.js';
import { openAIResponsesPlugin } from '../dist/index.js';
const card={schemaVersion:'1.0',id:'fixture',execution:{plugin:'@arcanai/plugin-openai',instance:'fixture',model:'fixture',options:{maxTokens:32}}};
function sdk(events, inspect=()=>{}) {
 const a=createArcanAI('off'); a.register({id:'fixture',plugin:openAIResponsesPlugin({apiKey:'secret-key',fetch:async(_,init)=>{
 inspect(JSON.parse(init.body));return new Response(events.map(e=>'data: '+JSON.stringify(e)+'\n\n').join(''));
 }})});return a;
}
test('Responses retains reasoning summary, exact reported usage and length termination',async()=>{
 const a=sdk([{type:'response.reasoning_summary_text.delta',delta:'reported summary'},
 {type:'response.incomplete',response:{status:'incomplete',incomplete_details:{reason:'max_output_tokens'},usage:{input_tokens:8,output_tokens:32,total_tokens:40,input_tokens_details:{cached_tokens:3},output_tokens_details:{reasoning_tokens:32}}}}]);
 const r=await a.generate({card,messages:[]});
 assert.equal(r.status,'success');assert.equal(r.finishReason,'max_output_tokens');assert.equal(r.reasoning,'reported summary');assert.equal(r.text,'');
 assert.deepEqual(r.usage,{inputTokens:8,outputTokens:32,totalTokens:40,cachedInputTokens:3,reasoningTokens:32});assert.equal(r.usage.visibleOutputTokens,undefined);
});
test('Responses rejects overwritten item identifiers and unmatched tool receipts before dispatch',async()=>{
 const events=[{type:'response.output_item.added',item:{type:'function_call',id:'x',call_id:'a',name:'read'}},
 {type:'response.output_item.added',item:{type:'function_call',id:'x',call_id:'b',name:'read'}},
 {type:'response.function_call_arguments.done',item_id:'x',arguments:'{}'},{type:'response.completed',response:{status:'completed'}}];
 assert.equal((await sdk(events).generate({card,messages:[]})).status,'error');
 let called=false;const r=await sdk([],()=>{called=true;}).generate({card,messages:[{role:'tool',content:'unmatched',toolCallId:'no'}]});
 assert.equal(r.error?.code,'INVALID_TOOL_HISTORY');assert.equal(called,false);
});

test('Responses call order follows provider output indices rather than packet arrival',async()=>{
 const events=[{type:'response.output_item.added',output_index:2,item:{type:'function_call',id:'b',call_id:'b',name:'inspect'}},
 {type:'response.function_call_arguments.done',item_id:'b',arguments:'{"key":"B"}'},
 {type:'response.output_item.added',output_index:1,item:{type:'function_call',id:'a',call_id:'a',name:'inspect'}},
 {type:'response.function_call_arguments.done',item_id:'a',arguments:'{"key":"A"}'},
 {type:'response.completed',response:{status:'completed'}}];
 const r=await sdk(events).generate({card,messages:[]});assert.equal(r.status,'success');assert.deepEqual(r.toolCalls.map(c=>c.id),['a','b']);
});
test('Responses explicitly rejects reasoning tool continuation without opaque reasoning items',async()=>{
 let called=false;const r=await sdk([],()=>{called=true;}).generate({card,messages:[{role:'assistant',content:'',toolCalls:[{id:'a',name:'read',arguments:{}}]},{role:'tool',toolCallId:'a',content:'ok'}],providerOptions:{reasoning:{effort:'low'}}});
 assert.equal(r.error?.code,'UNSUPPORTED_CAPABILITY');assert.equal(called,false);
});
