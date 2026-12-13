import test from 'node:test';
import assert from 'node:assert/strict';
import { createArcanAI, parseModelCard, validateCapabilityEvidence } from '../src/index.js';
import type { CapabilityEvidence, ModelPlugin } from '../src/index.js';
const card={schemaVersion:'1.0' as const,id:'fixture',execution:{plugin:'fixture',instance:'local',model:'fixture',options:{maxTokens:32}}};
const evidence=(scope:'model'|'runtime',features:CapabilityEvidence['features'],limits?:CapabilityEvidence['limits']):CapabilityEvidence=>({schemaVersion:'1',scope,model:'fixture',source:scope==='model'?'model-declared':'runtime-observed',features,limits});
function runtime(observations:CapabilityEvidence[]=[]) {
 let calls=0;const engine=createArcanAI('off');
 const plugin:ModelPlugin={id:'fixture',descriptor:{schemaVersion:'1',features:{text:'supported',jsonSchema:'supported',reasoningControl:'unsupported',streaming:'supported'},samplingControls:['maxTokens']},async execute(){calls++;return {text:'ok'};}};
 engine.register({id:'local',plugin,capabilityEvidence:observations});return {engine,calls:()=>calls};
}
test('discovery is side-effect free, scoped and does not promote plugin support to model/runtime proof',()=>{
 const a=runtime();const view=a.engine.capabilities(card);assert.equal(a.calls(),0);
 assert.equal(view.features.jsonSchema.integration,'supported');assert.equal(view.features.jsonSchema.effective,'unknown');
 assert.equal(view.features.image.effective,'unknown');assert.equal(view.features.reasoningControl.effective,'unsupported');
 assert.equal(view.evidence[0]?.source,'plugin-declared');
});
test('requirements reject unknown, unsupported and incompatible sampling before dispatch',async()=>{
 const a=runtime();for(const request of [{requiredCapabilities:['jsonSchema' as const]}, {requiredCapabilities:['reasoningControl' as const]}, {options:{temperature:0}}]){
 const result=await a.engine.generate({card,messages:[],...request});assert.equal(result.status,'unavailable');assert.equal(result.error?.code,'UNSUPPORTED_CAPABILITY');}
 assert.equal(a.calls(),0);
});
test('model and runtime claims are both required, denials veto, and evidence snapshots remain independent',async()=>{
 const model=evidence('model',{jsonSchema:'supported'}),observed=evidence('runtime',{jsonSchema:'supported'});
 const a=runtime([observed]);const withModel=parseModelCard({...card,execution:{...card.execution,capabilities:model}});
 assert.equal(a.engine.capabilities(withModel).features.jsonSchema.effective,'supported');
 observed.features!.jsonSchema='unsupported';assert.equal(a.engine.capabilities(withModel).features.jsonSchema.effective,'supported');
 const report=a.engine.capabilities(withModel);report.features.jsonSchema.effective='unsupported';
 assert.equal((await a.engine.generate({card:withModel,messages:[],requiredCapabilities:['jsonSchema']})).status,'success');
 const other=runtime([evidence('runtime',{jsonSchema:'unsupported'})]);assert.equal(other.engine.capabilities(withModel).features.jsonSchema.effective,'unsupported');
});
test('model-bound observations do not leak across models; unknown is distinct from unsupported',()=>{
 const a=runtime([evidence('runtime',{jsonSchema:'supported'})]);const different={...card,execution:{...card.execution,model:'other'}};
 assert.equal(a.engine.capabilities(different).features.jsonSchema.effective,'unknown');
});
test('exact context accounting enforces input plus reservation without truncation or budget mutation',async()=>{
 const a=runtime([evidence('runtime',{}, {allocatedContext:64,maxOutputTokens:40})]);
 for(const context of [{preparedInputTokens:33,reservedOutputTokens:32},{preparedInputTokens:10,reservedOutputTokens:31}])
 assert.equal((await a.engine.generate({card,messages:[],context})).status,'unavailable');
 assert.equal(a.calls(),0);
 assert.equal((await a.engine.generate({card,messages:[],context:{preparedInputTokens:32,reservedOutputTokens:32}})).status,'success');
 assert.equal((await runtime().engine.generate({card,messages:[],context:{preparedInputTokens:1,reservedOutputTokens:32}})).status,'unavailable');
});
test('descriptor/evidence validation rejects unknown features, invalid limits, mismatched model and unreferenced verification',()=>{
 for(const bad of [evidence('model',{}, {allocatedContext:64}),{...evidence('runtime',{}),model:'wrong'}, {...evidence('runtime',{}),features:{invented:'supported'}}, {...evidence('runtime',{}),source:'conformance-verified'}])
 assert.throws(()=>validateCapabilityEvidence(bad,'fixture'));
 assert.throws(()=>runtime([evidence('runtime',{}, {allocatedContext:-1})]));
});
test('legacy four-capability declarations remain usable and cannot override plugin denials',async()=>{
 const engine=createArcanAI('off');engine.register({id:'local',capabilities:{schemaVersion:'1',modalities:['text'],streaming:false,toolCalls:true},plugin:{id:'fixture',async execute(){return {text:'ok'};}}});
 assert.equal((await engine.generate({card,messages:[],requiredCapabilities:['toolCalls']})).status,'success');
 assert.equal(engine.capabilities(card).features.toolCalls.effective,'unknown');
});

test('optional runtime helper support requires selected-runtime evidence rather than a generic endpoint assumption',()=>{
 const engine=createArcanAI('off');const plugin:ModelPlugin={id:'fixture',descriptor:{schemaVersion:'1',features:{tokenCounting:'supported',runtimeInspection:'supported'}},async execute(){return {text:'ok'};}};
 engine.register({id:'local',plugin});assert.equal(engine.capabilities(card).features.tokenCounting.integration,'supported');assert.equal(engine.capabilities(card).features.tokenCounting.effective,'unknown');
 engine.register({id:'observed',plugin,capabilityEvidence:[evidence('runtime',{tokenCounting:'supported',runtimeInspection:'supported'})]});
 assert.equal(engine.capabilities(card,'observed').features.tokenCounting.effective,'supported');
});

test('malformed legacy declarations cannot be coerced into supported capabilities',()=>{
 const engine=createArcanAI('off');
 for(const capabilities of [{schemaVersion:'1',modalities:['text'],streaming:'false',toolCalls:true},{schemaVersion:'1',modalities:['audio'],streaming:true,toolCalls:true}])
 assert.throws(()=>engine.register({id:'malformed',plugin:{id:'fixture',async execute(){return {text:'ok'};}},capabilities:capabilities as never}),/Legacy capabilities/);
});
