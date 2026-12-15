import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculateContextTokens } from '@earendil-works/pi-coding-agent';
import { normalizeContext } from '@earendil-works/pi-ai';
import { fixture, server } from './helpers.mjs';
import { createIntegration } from '../src/integration.mjs';

const context=()=>normalizeContext({systemPrompt:'Be concise',messages:[{role:'user',content:'hello',timestamp:Date.now()}]});
async function consume(i,ctx=context(),options={}) { const s=i.streamSimple(i.models()[0],ctx,options);const events=[];for await(const e of s)events.push(e);return {events,result:await s.result()}; }

test('actual SDK HTTP streaming, Pi events, Unicode, instrumentation, nullable accounting and repeated execution',async t=>{
  const http=await server();t.after(()=>http.close());const reports=[],warnings=[];
  const i=createIntegration(await fixture(http.endpoint),{report:r=>reports.push(r),warn:r=>warnings.push(r)});i.activatePolicy('balanced');
  let payload=0,response=0,events=0;
  const a=await consume(i,context(),{onPayload:body=>{payload++;return body;},onResponse:r=>{response++;assert.equal(r.status,200);},onProviderStreamEvent:()=>{events++;}});
  assert.equal(a.result.stopReason,'stop');assert.equal(a.result.content[0].text,'héllo ✓');assert.equal(payload,1);assert.equal(response,1);assert.ok(events>2);
  assert.equal(a.events.filter(e=>['done','error'].includes(e.type)).length,1);
  assert.equal(calculateContextTokens(a.result.usage),12);
  const accounting=a.result.diagnostics.find(d=>d.type==='arcanai-accounting').details;
  assert.equal(accounting.exact.cachedInputTokens,0);assert.equal(accounting.exact.cacheWriteTokens,null);assert.equal(accounting.estimatedCost.amount,null);
  assert.ok(warnings.length);assert.equal((await consume(i)).result.stopReason,'stop');assert.equal(http.state.requests.length,2);
  assert.equal(reports.filter(r=>r.type==='accounting').length,2);
});

test('unavailable models, incomplete counts, malformed streams and provider denial fail visibly then recover',async t=>{
  const http=await server();t.after(()=>http.close());const i=createIntegration(await fixture(http.endpoint));i.activatePolicy('balanced');
  for(const [mode,pattern] of [['missing',/no longer eligible/],['no-usage',/accounting path blocked/],['malformed',/ArcanAI error/],['unauthorized',/ArcanAI error/]]) {
    http.state.mode=mode;const a=await consume(i);assert.equal(a.result.stopReason,'error',mode);assert.match(a.result.errorMessage,pattern);
    assert.equal(a.events.filter(e=>['done','error'].includes(e.type)).length,1);assert.ok(a.result.diagnostics.some(d=>d.type==='arcanai-failure'));
    http.state.mode='text';assert.equal((await consume(i)).result.stopReason,'stop');
  }
});

test('cancellation retains partial text and subsequent request succeeds',async t=>{
  const http=await server();t.after(()=>http.close());const i=createIntegration(await fixture(http.endpoint));i.activatePolicy('balanced');http.state.mode='stall';
  const controller=new AbortController();const s=i.streamSimple(i.models()[0],context(),{signal:controller.signal});
  for await(const e of s)if(e.type==='text_delta')controller.abort('operator cancelled');
  const r=await s.result();assert.equal(r.stopReason,'aborted');assert.equal(r.content[0].text,'partial');
  assert.equal(r.diagnostics.find(d=>d.type==='arcanai-accounting').details.exact.inputTokens,null);
  http.state.mode='text';assert.equal((await consume(i)).result.stopReason,'stop');
});

test('native tool proposals/results pass through Pi format; no tools executed by the integration',async t=>{
  const http=await server();t.after(()=>http.close());http.state.mode='tool';const i=createIntegration(await fixture(http.endpoint));i.activatePolicy('balanced');
  const tools=[{name:'fixture_echo',description:'echo fixture',parameters:{type:'object',properties:{text:{type:'string'}},required:['text']}}];
  const ctx=normalizeContext({systemPrompt:'Use the tool',tools,messages:[{role:'user',content:'echo hello',timestamp:Date.now()}]});
  const a=await consume(i,ctx);assert.equal(a.result.stopReason,'toolUse');assert.deepEqual(a.result.content[0].arguments,{text:'hello'});
  assert.ok(a.events.some(e=>e.type==='toolcall_end'));assert.equal(http.state.requests.length,1);
  ctx.messages.push(a.result,{role:'toolResult',toolCallId:'call1',toolName:'fixture_echo',content:[{type:'text',text:'hello'}],isError:false,timestamp:Date.now()});
  assert.equal((await consume(i,ctx)).result.stopReason,'stop');assert.ok(http.state.requests[1].messages.some(m=>m.role==='tool'&&m.tool_call_id==='call1'));
});

test('unsafe cache accounting, unsupported inputs and unauthorized payload substitutions are blocked',async t=>{
  const http=await server();t.after(()=>http.close());const i=createIntegration(await fixture(http.endpoint));i.activatePolicy('balanced');
  const ctx=context();ctx.messages.push({role:'assistant',content:[],timestamp:Date.now(),usage:{input:1,output:1,cacheRead:2,cacheWrite:0}});
  assert.match((await consume(i,ctx)).result.errorMessage,/cache-history/);
  assert.match((await consume(i,context(),{onPayload:p=>({...p,model:'substituted'})})).result.errorMessage,/substitute model/);
  assert.match((await consume(i,context(),{reasoning:'high'})).result.errorMessage,/Unsupported Pi option/);
  assert.equal((await consume(i)).result.stopReason,'stop');
});

test('response-observer failure closes the response and subsequent requests recover; empty and length outputs retain their meaning',async t=>{
  const http=await server();t.after(()=>http.close());const i=createIntegration(await fixture(http.endpoint));i.activatePolicy('balanced');
  const failed=await consume(i,context(),{onResponse:()=>{throw new Error('fixture observer failure');}});
  assert.equal(failed.result.stopReason,'error');assert.match(failed.result.errorMessage,/fixture observer failure/);
  http.state.mode='empty';assert.equal((await consume(i)).result.content.length,0);
  http.state.mode='length';assert.equal((await consume(i)).result.stopReason,'length');
  http.state.mode='text';assert.equal((await consume(i)).result.stopReason,'stop');
});

test('cached usage outside the active transcript blocks dispatch before any provider request',async t=>{
 const http=await server();t.after(()=>http.close());const history=[{role:'assistant',usage:{cacheRead:5,cacheWrite:0}}];
 const i=createIntegration(await fixture(http.endpoint),{accountingHistory:()=>history});i.activatePolicy('balanced');
 const result=await consume(i);assert.equal(result.result.stopReason,'error');assert.match(result.result.errorMessage,/cache-history/);assert.equal(http.state.requests.length,0);
 history.length=0;assert.equal((await consume(i)).result.stopReason,'stop');
});

test('SDK structured-output assessment is retained and invalid JSON never becomes a completed Pi answer',async t=>{
 const {digest}=await import('../src/selection.mjs');const http=await server();t.after(()=>http.close());const data=await fixture(http.endpoint);
 const c=data.config.candidates[0];c.card.schemaVersion='1.1';c.card.execution.structuredOutput={mode:'prompted-json'};c.cardDigest=digest(c.card);
 const i=createIntegration(data);i.activatePolicy('balanced');const result=await consume(i);
 assert.equal(result.result.stopReason,'error');assert.match(result.result.errorMessage,/Structured-output contract/);
 assert.equal(result.result.diagnostics.find(d=>d.type==='arcanai-accounting').details.structuredOutput.status,'invalid-json');
});

test('primary response-observer and secondary cleanup diagnostics survive SDK normalization',async t=>{
 const http=await server();t.after(()=>http.close());const i=createIntegration(await fixture(http.endpoint));i.activatePolicy('balanced');
 const result=await consume(i,context(),{fetch:async()=>({status:200,headers:new Headers(),body:{cancel:async()=>{throw Object.assign(new Error('fixture cleanup failed'),{code:'E_CLEANUP'});}}}),onResponse:()=>{throw Object.assign(new Error('fixture observer failed'),{code:'E_OBSERVER'});}});
 assert.equal(result.result.stopReason,'error');
 const causes=result.result.diagnostics.filter(d=>d.type==='arcanai-integration-cause');
 assert.ok(causes.some(d=>d.details.stage==='response-observer'&&d.details.cause.code==='E_OBSERVER'));
 assert.ok(causes.some(d=>d.details.stage==='response-cleanup'&&d.details.cause.code==='E_CLEANUP'));
 assert.equal((await consume(i)).result.stopReason,'stop');
});
