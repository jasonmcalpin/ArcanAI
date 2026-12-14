import test from 'node:test';
import assert from 'node:assert/strict';
import {createArcanAI,prepareStructuredOutput,structuredOutputResult,validateStructuredOutput,parseModelCard} from '../src/index.js';
import type {ExecutionCard,PluginExecutionResult,StructuredOutputRequest,ModelPlugin}from '../src/types.js';
const schema={type:'object',properties:{value:{type:'string'}},required:['value'],additionalProperties:false};
const spec:StructuredOutputRequest={mode:'native-schema',schema};
const card:ExecutionCard={schemaVersion:'1.0',id:'test',execution:{plugin:'test',instance:'test',model:'model'}};
const evidence=(scope:'model'|'runtime')=>({schemaVersion:'1' as const,scope,source:scope==='model'?'model-declared' as const:'runtime-observed' as const,model:'model',features:{jsonSchema:'supported' as const,jsonMode:'supported' as const}});
function runtime(reply:PluginExecutionResult){let calls=0;const engine=createArcanAI();const plugin:ModelPlugin={id:'test',descriptor:{schemaVersion:'1',features:{text:'supported',jsonSchema:'supported',jsonMode:'supported'}},async execute(r){calls++;assert.deepEqual(r.messages,[{role:'user',content:'original'}]);return reply;}};engine.register({id:'test',plugin,capabilityEvidence:[evidence('model'),evidence('runtime')]});return {engine,calls:()=>calls};}
test('portable schema validates definitions without coercion, defaults, refs or arbitrary executable fields',()=>{
 assert.deepEqual(validateStructuredOutput(spec),spec);
 for(const bad of [{...spec,schema:{$ref:'https://untrusted/schema'}},{...spec,schema:{...schema,pattern:'.*'}},{...spec,schema:{...schema,default:{value:'secret'}}},{...spec,schema:{type:'object',properties:{value:{type:'string'}}}},{mode:'unknown'},{mode:'native-schema'}])assert.throws(()=>validateStructuredOutput(bad));
 assert.throws(()=>validateStructuredOutput({mode:'native-schema',schema:{...schema,properties:{value:{type:'string',description:'x'.repeat(200001)}}}}));
});
test('separates requested native enforcement, valid structure and execution success; no semantic claim',async()=>{
 const {engine,calls}=runtime({text:'{"value":"factually-wrong-but-well-shaped"}',outputStatus:'complete',finishReason:'stop'});
 const r=await engine.generate({card,messages:[{role:'user',content:'original'}],structuredOutput:spec});
 assert.equal(r.status,'success');assert.equal(r.structuredOutput?.status,'valid');assert.equal(r.structuredOutput?.enforcement,'provider-requested');assert.deepEqual(r.structuredOutput?.value,{value:'factually-wrong-but-well-shaped'});assert.equal(calls(),1);
});
test('unknown or unsupported native capability fails before dispatch, never downgrades',async()=>{
 let calls=0;const a=createArcanAI();a.register({id:'test',plugin:{id:'test',descriptor:{schemaVersion:'1',features:{jsonSchema:'supported'}},async execute(){calls++;return {text:'{}'};}}});
 const r=await a.generate({card,messages:[],structuredOutput:spec});assert.equal(r.status,'unavailable');assert.equal(r.error?.code,'UNSUPPORTED_CAPABILITY');assert.equal(calls,0);
});
test('prompted mode does not need native capability and preserves caller input',async()=>{
 const {engine}=runtime({text:'{"value":"x"}',outputStatus:'complete'});
 const r=await engine.generate({card,messages:[{role:'user',content:'original'}],structuredOutput:{mode:'prompted-json',schema}});assert.equal(r.structuredOutput?.status,'valid');assert.equal(r.structuredOutput?.enforcement,'prompted');
});
test('JSON syntax, schema mismatch, refusal, tools, unknown completion, partial and length differ',()=>{
 const p=prepareStructuredOutput(spec);
 const run=(extra:Record<string,unknown>)=>structuredOutputResult(p,{executionId:'x',status:'success',outputStatus:'complete',text:'{"value":"x"}',...extra});
 assert.equal(run({text:'{"value":2}'}).status,'schema-mismatch');
 assert.equal(run({text:'```json\n{"value":"x"}\n```\nnotes'}).status,'invalid-json');
 assert.equal(run({refusal:'No'}).status,'refused');
 assert.equal(run({outputStatus:'refused'}).status,'refused');
 assert.equal(run({outputStatus:'incomplete'}).status,'incomplete');
 assert.equal(run({status:'cancelled'}).status,'not-evaluated');
 assert.equal(run({outputStatus:undefined}).status,'completion-unverified');
 assert.equal(run({toolCalls:[{id:'x',name:'tool',arguments:{}}]}).status,'tool-call');
 assert.equal(run({text:''}).status,'invalid-json');
 assert.ok(!('value'in run({text:'{"value":2}'})));
});
test('streaming refusal remains separate and bounded; recovery on same instance',async()=>{
 let first=true;const a=createArcanAI();a.register({id:'test',limits:{maxOutputBytes:100},plugin:{id:'test',async *stream(){if(first){yield {type:'refusal-delta',text:'Not permitted'};yield {type:'completed',outputStatus:'refused'};first=false;}else{yield {type:'text-delta',text:'{"value":"x"}'};yield {type:'completed',outputStatus:'complete'};}}}});
 const request={card,messages:[],structuredOutput:{mode:'prompted-json' as const,schema}};
 const r=await a.generate(request);assert.equal(r.refusal,'Not permitted');assert.equal(r.text,'');assert.equal(r.structuredOutput?.status,'refused');assert.equal((await a.generate(request)).structuredOutput?.status,'valid');
});
test('schema mismatch preserves original text and usage; next generation is independent',async()=>{
 const {engine}=runtime({text:'{"value":42}',outputStatus:'complete',usage:{outputTokens:4}});
 const request={card,messages:[{role:'user' as const,content:'original'}],structuredOutput:spec};
 for(let i=0;i<2;i++){const r=await engine.generate(request);assert.equal(r.status,'success');assert.equal(r.structuredOutput?.status,'schema-mismatch');assert.equal(r.text,'{"value":42}');assert.equal(r.usage?.outputTokens,4);}
});

test('structured card defaults require a version that older SDKs reject',()=>{
 assert.throws(()=>parseModelCard({...card,execution:{...card.execution,structuredOutput:spec}}),/1.1/);
 const parsed=parseModelCard({...card,schemaVersion:'1.1',execution:{...card.execution,structuredOutput:spec}});
 assert.equal(parsed.schemaVersion,'1.1');assert.deepEqual(parsed.execution.structuredOutput,spec);
});
