import test from 'node:test';
import assert from 'node:assert/strict';
import {createArcanAI} from '../../../dist/src/index.js';
import {geminiGenerateContentPlugin} from '../dist/index.js';
const encode=new TextEncoder();
function setup(packets,config={}) {
 let count=0,wire,transport;
 const plugin=geminiGenerateContentPlugin({apiKey:'fixture-secret',fetch:async(url,init)=>{
  count++;wire=JSON.parse(init.body);transport={url:String(url),headers:init.headers,redirect:init.redirect};
  const stream=new ReadableStream({start(c){for(const packet of packets)c.enqueue(encode.encode('data: '+JSON.stringify(packet)+'\r\n\r\n'));c.close();}});
  return new Response(stream);
 },...config});
 const engine=createArcanAI('off');engine.register({id:'gemini',plugin,capabilityEvidence:['model','runtime'].map(scope=>({schemaVersion:'1',scope,source:scope==='model'?'model-declared':'runtime-observed',model:'fixture-model',features:{jsonMode:'supported',jsonSchema:'supported'}}))});
 const card={schemaVersion:'1.0',id:'fixture',execution:{plugin:plugin.id,instance:'gemini',model:'fixture-model',options:{maxTokens:32,temperature:0,topP:1}}};
 return {engine,plugin,card,run:extra=>engine.generate({card,messages:[{role:'user',content:'input'}],...extra}),observed:()=>({count,wire,transport})};
}
const answer=(parts=[{text:'answer'}],finishReason='STOP',usageMetadata)=>[{candidates:[{index:0,content:{parts},finishReason}],...(usageMetadata?{usageMetadata}:{})}];
const schema={type:'object',properties:{ok:{type:'boolean'}},required:['ok'],additionalProperties:false};
test('native schema and ordered inputs use GenerateContent, with host-only credentials',async()=>{
 const s=setup(answer([{text:'{"ok":true}'}]));
 const result=await s.run({messages:[{role:'system',content:'first'},{role:'system',content:'second'},{role:'user',content:'one'},{role:'user',content:[{type:'text',text:'two'}]}],structuredOutput:{mode:'native-schema',schema},providerOptions:{thinkingConfig:{includeThoughts:true,thinkingBudget:128}}});
 assert.equal(result.structuredOutput.status,'valid');
 const {wire,transport}=s.observed();assert.deepEqual(wire.contents.map(c=>c.parts[0].text),['one','two']);
 assert.deepEqual(wire.systemInstruction.parts,[{text:'first'},{text:'second'}]);
 assert.deepEqual(wire.generationConfig,{maxOutputTokens:32,temperature:0,topP:1,thinkingConfig:{includeThoughts:true,thinkingBudget:128},responseMimeType:'application/json',responseJsonSchema:schema});
 assert.equal(transport.headers['x-goog-api-key'],'fixture-secret');assert.equal(transport.redirect,'error');assert.ok(!transport.url.includes('fixture-secret'));
});
test('reasoning, visible output, provider identity and reported usage remain distinct',async()=>{
 const s=setup([{...answer([{text:'summary',thought:true,thoughtSignature:'private-state'},{text:'answer'},{text:'',thoughtSignature:'private-state'}],'STOP',{promptTokenCount:9,candidatesTokenCount:5,thoughtsTokenCount:2,totalTokenCount:16,cachedContentTokenCount:3})[0],modelVersion:'observed-model'}]);
 const result=await s.run();assert.equal(result.text,'answer');assert.equal(result.reasoning,'summary');
 assert.deepEqual(result.usage,{inputTokens:9,visibleOutputTokens:5,reasoningTokens:2,outputTokens:7,totalTokens:16,cachedInputTokens:3});
 assert.equal(result.providerMetadata.modelVersion,'observed-model');assert.ok(!JSON.stringify(result).includes('private-state'));
 const missing=await setup(answer([{text:'answer'}],'STOP',{candidatesTokenCount:5})).run();assert.deepEqual(missing.usage,{visibleOutputTokens:5});
 const privateResult=await s.run({captureReasoning:false});assert.equal(privateResult.reasoning,undefined);
});
test('token-limited reasoning-only and prompt refusal remain terminal observations',async()=>{
 const limited=await setup(answer([{text:'summary',thought:true}],'MAX_TOKENS')).run();assert.equal(limited.text,'');assert.equal(limited.outputStatus,'incomplete');assert.equal(limited.finishReason,'MAX_TOKENS');
 const refused=await setup([{promptFeedback:{blockReason:'SAFETY'}}]).run({structuredOutput:{mode:'native-schema',schema}});assert.equal(refused.structuredOutput.status,'refused');
});
for(const [name,extra,code]of [
 ['assistant replay',{messages:[{role:'assistant',content:'prior'}]},'UNSUPPORTED_CAPABILITY'],
 ['tool receipt',{messages:[{role:'tool',content:'receipt',toolCallId:'a',toolName:'x'}]},'UNSUPPORTED_CAPABILITY'],
 ['tools',{providerOptions:{tools:[]}},'UNSUPPORTED_OPTION'],
 ['developer',{messages:[{role:'developer',content:'instruction'}]},'UNSUPPORTED_MESSAGE_ROLE'],
 ['late system',{messages:[{role:'user',content:'one'},{role:'system',content:'late'}]},'UNSUPPORTED_MESSAGE_ROLE'],
 ['image',{messages:[{role:'user',content:[{type:'image',source:{type:'url',url:'https://example.com/a'}}]}]},'UNSUPPORTED_CONTENT'],
 ['unknown option',{providerOptions:{apiKey:'untrusted'}},'UNSUPPORTED_OPTION'],
 ['invalid thought config',{providerOptions:{thinkingConfig:{thinkingBudget:1,thinkingLevel:'HIGH'}}},'INVALID_OPTIONS'],
 ['unsupported schema keyword',{structuredOutput:{mode:'native-schema',schema:{...schema,properties:{ok:{type:'boolean',const:true}}}}},'OUTPUT_SCHEMA_UNSUPPORTED'],
 ['conflicting native format',{structuredOutput:{mode:'native-schema',schema},providerOptions:{responseMimeType:'text/plain'}},'OPTION_CONFLICT'],
])test(name+' rejected before transport',async()=>{const s=setup(answer());const r=await s.run(extra);assert.equal(r.error?.code,code);assert.equal(s.observed().count,0);});
for(const [name,packets]of [
 ['missing terminal',[{candidates:[{content:{parts:[{text:'partial'}]}}]}]],
 ['duplicate terminal',[...answer(),...answer()]],
 ['multiple candidates',[{candidates:[{index:0},{index:1}]}]],
 ['unexpected function',answer([{functionCall:{name:'x',args:{}}}])],
 ['bad usage',answer([{text:'partial'}],'STOP',{thoughtsTokenCount:-1})],
 ['provider error',[{error:{message:'fixture-secret'}}]],
])test(name+' fails without inventing success',async()=>{const r=await setup(packets).run();assert.equal(r.status,'error');assert.ok(!JSON.stringify(r).includes('fixture-secret'));});
test('credential and endpoint validation do not dispatch',()=>{
 for(const c of [{apiKey:''},{apiKey:'x',baseUrl:'http://example.com/v1beta/'},{apiKey:'x',baseUrl:'https://example.com/v1beta/?key=x'}])assert.throws(()=>geminiGenerateContentPlugin(c));
});
test('transport credentials redacted, malformed model never dispatches',async()=>{
 const s=setup([],{fetch:async()=>{throw Error('fixture-secret transport');}});const r=await s.run();assert.ok(!JSON.stringify(r).includes('fixture-secret'));
 const bad=setup(answer());const invalid=await bad.run({card:{...bad.card,execution:{...bad.card.execution,model:'../model'}}});assert.equal(invalid.status,'error');assert.equal(bad.observed().count,0);
});

test('failure preserves emitted prefix and previously reported usage',async()=>{
 const r=await setup([{candidates:[{content:{parts:[{text:'partial'}]}}],usageMetadata:{promptTokenCount:9,candidatesTokenCount:2,thoughtsTokenCount:1}}, {error:{message:'provider failure'}}]).run();
 assert.equal(r.status,'error');assert.equal(r.text,'partial');assert.equal(r.usage.outputTokens,3);assert.equal(r.usage.reasoningTokens,1);
});
