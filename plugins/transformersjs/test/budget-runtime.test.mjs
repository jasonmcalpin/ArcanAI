import test from 'node:test';
import assert from 'node:assert/strict';
import {createArcanAI,parseModelCard} from '../../../dist/src/index.js';
import {loadTransformersJsInstance} from '../dist/index.js';

function fixture(kind='pipeline') {
  const state={encoded:[],templates:[],calls:[],fail:false,cancel:false,disposed:false};
  const tokenizer=Object.assign((text, options)=>{state.encoded.push({text,options});return {input_ids:{dims:[1,text.length],data:Array(text.length).fill(1)}};},
    {apply_chat_template(messages,options){state.templates.push({messages,options});return (options.enable_thinking===false?'OFF:':'ON:')+messages.map(m=>m.content).join('|');}});
  const model={config:{max_position_embeddings:64},async generate(options){state.calls.push(options);state.onGenerate?.();if(state.fail){state.fail=false;throw Error('model fault');}if(state.cancel){options.stopping_criteria[0].interrupt();}const count=options.max_new_tokens;for(let i=0;i<count;i++)options.streamer.settings.token_callback_function();options.streamer.settings.callback_function('answer');return {dims:[1,options.input_ids.dims[1]+count]};},async dispose(){state.disposed=true;}};
  const pipeline=Object.assign(async()=>{throw Error('strict path must use the exact prepared IDs');},{tokenizer,model,dispose:()=>model.dispose()});
  const processor=Object.assign(async text=>tokenizer(text,{truncation:false}),{tokenizer,apply_chat_template:tokenizer.apply_chat_template});
  const sdk={InterruptableStoppingCriteria:class {reset(){}interrupt(){}},TextStreamer:class {constructor(_tokenizer,settings){this.settings=settings;}},async pipeline(){return pipeline;},AutoProcessor:{async from_pretrained(){return processor;}},Qwen3_5ForConditionalGeneration:{async from_pretrained(){return model;}},RawImage:{}};
  const card=parseModelCard({schemaVersion:'1.0',id:'budgeted',execution:{plugin:'@arcanai/plugin-transformersjs',instance:'budgeted',model:'fixture',options:{maxTokens:4},providerOptions:{tokenizerEncodeOptions:{enable_thinking:false}},runtime:{kind,revision:'fixture',device:'webgpu',dtype:'q4',contextTokens:32,...(kind==='pipeline'?{}:{modelClass:'Qwen3_5ForConditionalGeneration',processorClass:'AutoProcessor'})}}});
  return {state,sdk,card};
}
for(const kind of ['pipeline','direct-model'])test(`strict ${kind} counts prepared inputs, preserves template controls and rejects overflow before generation`,async()=>{
 const {state,sdk,card}=fixture(kind);const loaded=await loadTransformersJsInstance(card,{sdk});
 assert.equal(await loaded.runtime.countPreparedInput([{role:'user',content:'hi'}],{enable_thinking:false}),6);
 const engine=createArcanAI('off');engine.register({id:'budgeted',plugin:loaded.plugin});
 let result=await engine.generate({card,messages:[{role:'user',content:'hi'}]});
 assert.equal(result.status,'success');assert.deepEqual(result.usage,{inputTokens:6,outputTokens:4});assert.equal(result.providerMetadata.termination,'TOKEN_LIMIT');
 assert.equal(state.calls[0].input_ids.dims[1],6);assert.equal(state.encoded.every(x=>x.options.truncation===false),true);
 const before=state.calls.length;
 result=await engine.generate({card,messages:[{role:'user',content:'x'.repeat(30)}]});
 assert.equal(result.status,'error');assert.equal(result.error.code,'CONTEXT_LIMIT');assert.equal(state.calls.length,before);
 assert.equal((await engine.generate({card,messages:[{role:'user',content:'hi'}]})).status,'success');
 state.fail=true;assert.equal((await engine.generate({card,messages:[{role:'user',content:'hi'}]})).status,'error');
 assert.equal((await engine.generate({card,messages:[{role:'user',content:'hi'}]})).status,'success');
 const abort=new AbortController();abort.abort();assert.equal((await engine.generate({card,messages:[],signal:abort.signal})).status,'cancelled');
 assert.equal((await engine.generate({card,messages:[{role:'user',content:'hi'}]})).status,'success');
 const during=new AbortController();state.onGenerate=()=>during.abort();
 assert.equal((await engine.generate({card,messages:[{role:'user',content:'hi'}],signal:during.signal})).status,'cancelled');
 state.onGenerate=undefined;assert.equal((await engine.generate({card,messages:[{role:'user',content:'hi'}]})).status,'success');
 await loaded.dispose();assert.equal(state.disposed,true);
});
test('strict context above observed model capacity is rejected and loaded resources disposed',async()=>{
 const {state,sdk,card}=fixture();card.execution.runtime.contextTokens=128;
 await assert.rejects(loadTransformersJsInstance(card,{sdk}),/context/i);assert.equal(state.disposed,true);
});
test('explicit truncation is rejected before dispatch and a following generation works',async()=>{
 const {state,sdk,card}=fixture();const loaded=await loadTransformersJsInstance(card,{sdk});
 const engine=createArcanAI('off');engine.register({id:'budgeted',plugin:loaded.plugin});
 const invalid=structuredClone(card);invalid.execution.providerOptions.tokenizerEncodeOptions.truncation=true;
 const failed=await engine.generate({card:invalid,messages:[{role:'user',content:'hi'}]});
 assert.equal(failed.status,'error');assert.equal(failed.error.code,'INVALID_OPTIONS');assert.equal(state.calls.length,0);
 assert.equal((await engine.generate({card,messages:[{role:'user',content:'hi'}]})).status,'success');await loaded.dispose();
});
