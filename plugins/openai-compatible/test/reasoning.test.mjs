import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createArcanAI,parseModelCard} from '../../../dist/src/index.js';
import {openAICompatiblePlugin} from '../dist/index.js';
const card=parseModelCard({schemaVersion:'1.0',id:'provider-regression',execution:{plugin:'@arcanai/plugin-openai-compatible',instance:'test',model:'qwen4-35b-a3b',options:{maxTokens:1024}}});
function response(sse){const bytes=new TextEncoder().encode(sse);return new Response(new ReadableStream({start(c){for(let i=0;i<bytes.length;i+=17)c.enqueue(bytes.subarray(i,i+17));c.close();}}));}
function fixture(fetcher){const sdk=createArcanAI('off');sdk.register({id:'test',plugin:openAICompatiblePlugin({baseUrl:'http://127.0.0.1:12345/v1/',captureFailurePayloads:true,fetch:fetcher})});return sdk;}
function sse(packets){return packets.map(p=>'data: '+JSON.stringify(p)+'\n\n').join('')+'data: [DONE]\n\n';}
test('retained Qwen4 native batch preserves separate reasoning, calls, usage and provider timings',async()=>{
 const raw=readFileSync(new URL('./fixtures/qwen4-native-batch.sse',import.meta.url),'utf8');const sdk=fixture(async()=>response(raw));const events=[];
 for await(const e of sdk.stream({card,messages:[{role:'user',content:'Fixture replay'}]}))events.push(e);
 const result=events.at(-1).result;assert.equal(result.status,'success');assert.equal(result.text,'');assert.ok(result.reasoning.length>0);assert.equal(result.toolCalls.length,2);assert.equal(new Set(result.toolCalls.map(x=>x.id)).size,2);assert.deepEqual(result.toolCalls.map(x=>x.name),['wikipedia_search','wikipedia_search']);
 assert.ok(events.some(e=>e.type==='reasoning-delta'));assert.ok(events.some(e=>e.type==='tool-call-delta'));assert.equal(result.usage.outputTokens,94);assert.equal(result.usage.reasoningTokens,undefined);assert.equal(result.usage.visibleOutputTokens,undefined);assert.ok(result.timings.provider.outputGenerationMs>0);assert.ok(result.timings.firstReasoningMs>=0);assert.ok(result.timings.firstToolCallMs>=result.timings.firstReasoningMs);assert.equal(result.timings.firstVisibleMs,undefined);
});
test('reported reasoning usage is retained without inventing visible token usage',async()=>{
 const sdk=fixture(async()=>response(sse([{choices:[{delta:{reasoning_content:'private thought'}}]},{choices:[{delta:{content:'READY'},finish_reason:'stop'}],usage:{prompt_tokens:7,completion_tokens:5,total_tokens:12,prompt_tokens_details:{cached_tokens:2},completion_tokens_details:{reasoning_tokens:3}}}])));
 const r=await sdk.generate({card,messages:[]});assert.equal(r.text,'READY');assert.equal(r.reasoning,'private thought');assert.deepEqual(r.usage,{inputTokens:7,outputTokens:5,totalTokens:12,cachedInputTokens:2,reasoningTokens:3});assert.equal(r.usage.visibleOutputTokens,undefined);assert.ok(r.timings.firstVisibleMs>=r.timings.firstReasoningMs);
});
test('failed stream preserves partial output and usage, then another generation succeeds',async()=>{
 let broken=true;const sdk=fixture(async()=>response(broken?sse([{choices:[{delta:{reasoning_content:'thinking',content:'partial'}}],usage:{prompt_tokens:7,completion_tokens:4}},]).replace('data: [DONE]','data: broken'):sse([{choices:[{delta:{content:'READY'},finish_reason:'stop'}],usage:{prompt_tokens:7,completion_tokens:2}}])));
 const r=await sdk.generate({card,messages:[]});assert.equal(r.status,'error');assert.equal(r.text,'partial');assert.equal(r.reasoning,'thinking');assert.equal(r.usage.outputTokens,4);assert.equal(r.error.code,'INVALID_RESPONSE');broken=false;const next=await sdk.generate({card,messages:[]});assert.equal(next.status,'success');assert.equal(next.text,'READY');
});
test('native identifiers are unique and well formed, and failures retain a bounded diagnostic',async()=>{
 for(const ids of [['same','same'],[' '],['bad\nid'],[123]]) {
  const calls=ids.map((id,index)=>({index,id,function:{name:'read',arguments:'{}'}}));const sdk=fixture(async()=>response(sse([{choices:[{delta:{tool_calls:calls},finish_reason:'tool_calls'}]}])));const r=await sdk.generate({card,messages:[]});assert.equal(r.status,'error');assert.equal(r.error.code,'INVALID_RESPONSE');assert.ok(r.providerMetadata);assert.ok(r.providerMetadata.lastPayload.length<=4096);
 }
});
test('native history requires every originating call and exactly one associated receipt',async()=>{
 let invoked=false;const sdk=fixture(async()=>{invoked=true;return response(sse([{choices:[{delta:{content:'READY'},finish_reason:'stop'}]}]));});
 const assistant={role:'assistant',content:'',toolCalls:[{id:'one',name:'read',arguments:{path:'a'}},{id:'two',name:'read',arguments:{path:'b'}}]};const receipt=id=>({role:'tool',toolCallId:id,toolName:'read',content:'{}'});
 for(const messages of [[assistant,receipt('one')],[assistant,receipt('one'),receipt('one')],[receipt('unknown')],[{...assistant,toolCalls:[assistant.toolCalls[0],assistant.toolCalls[0]]},receipt('one')]]) {
  invoked=false;const r=await sdk.generate({card,messages});assert.equal(r.error.code,'INVALID_TOOL_HISTORY');assert.equal(invoked,false);
 }
 const r=await sdk.generate({card,messages:[assistant,receipt('one'),receipt('two')]});assert.equal(r.status,'success');assert.equal(r.text,'READY');
});
test('transport credentials are excluded from failure messages and bounded provider diagnostics',async()=>{
 const secret='transport-credential-value';const sdk=createArcanAI('off');sdk.register({id:'test',plugin:openAICompatiblePlugin({baseUrl:'http://127.0.0.1:12345/v1/',apiKey:secret,fetch:async()=>response(sse([{error:{message:'Refused '+secret}}]))})});const r=await sdk.generate({card,messages:[]});assert.equal(r.status,'error');assert.ok(!JSON.stringify(r).includes(secret));assert.ok(JSON.stringify(r).includes('[REDACTED]'));
});
test('reasoning capture can be omitted without mixing it into visible output or losing event timing',async()=>{
 const sdk=fixture(async()=>response(sse([{choices:[{delta:{reasoning_content:'private'}}]},{choices:[{delta:{content:'READY'},finish_reason:'stop'}],usage:{completion_tokens:5}}])));const r=await sdk.generate({card,messages:[],captureReasoning:false});assert.equal(r.text,'READY');assert.equal(r.reasoning,undefined);assert.ok(r.timings.firstReasoningMs>=0);assert.equal(r.usage.reasoningTokens,undefined);
});
test('malformed tool arguments retain prior calls/output and can recover on the same SDK',async()=>{
 let broken=true;const sdk=fixture(async()=>response(sse(broken?[{choices:[{delta:{content:'prefix',reasoning_content:'thought',tool_calls:[{index:0,id:'first',function:{name:'read',arguments:'{}'}},{index:1,id:'second',function:{name:'read',arguments:'{'}}]},finish_reason:'tool_calls'}],usage:{prompt_tokens:5,completion_tokens:9}}]:[{choices:[{delta:{content:'READY'},finish_reason:'stop'}]}])));const r=await sdk.generate({card,messages:[]});assert.equal(r.status,'error');assert.equal(r.text,'prefix');assert.equal(r.reasoning,'thought');assert.equal(r.toolCalls.length,1);assert.equal(r.usage.outputTokens,9);assert.equal(r.providerMetadata.toolCallFragments.length,2);broken=false;assert.equal((await sdk.generate({card,messages:[]})).text,'READY');
});
test('failure payload capture is opt in and originating IDs cannot be reused',async()=>{
 const sdk=createArcanAI('off');sdk.register({id:'test',plugin:openAICompatiblePlugin({baseUrl:'http://127.0.0.1:12345/v1/',fetch:async()=>response(sse([{choices:[{delta:{tool_calls:[{index:0,id:'used',function:{name:'read',arguments:'{}'}}]},finish_reason:'tool_calls'}]}]))})});
 const r=await sdk.generate({card,messages:[{role:'assistant',content:'',toolCalls:[{id:'used',name:'read',arguments:{}}]},{role:'tool',toolCallId:'used',toolName:'read',content:'{}'}]});assert.equal(r.status,'error');assert.equal(r.providerMetadata.lastPayload,undefined);assert.equal(r.providerMetadata.toolCallFragments,undefined);
});
