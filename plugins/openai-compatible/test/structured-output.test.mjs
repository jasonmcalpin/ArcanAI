import test from 'node:test';import assert from 'node:assert/strict';
import {createArcanAI}from'../../../dist/src/index.js';
import {openAICompatiblePlugin}from'../dist/index.js';
const spec={mode:'native-schema',schema:{type:'object',properties:{answer:{type:'integer'}},required:['answer'],additionalProperties:false}};
const card={schemaVersion:'1.0',id:'x',execution:{plugin:'@arcanai/plugin-openai-compatible',instance:'x',model:'model'}};
test('structured native conflicts reject without dispatch and recovery preserves instance',async()=>{
 let dispatched=0;const a=createArcanAI();a.register({id:'x',plugin:openAICompatiblePlugin({baseUrl:'http://localhost:1/v1/',fetch:async()=>{dispatched++;return new Response('data: {"choices":[{"delta":{"content":"{\\"answer\\":7}"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');}}),capabilityEvidence:['model','runtime'].map(scope=>({schemaVersion:'1',scope,source:'model-declared',model:'model',features:{jsonSchema:'supported'}}))});
 const bad=await a.generate({card,messages:[],structuredOutput:spec,providerOptions:{response_format:{type:'json_object'}}});assert.equal(bad.error.code,'OPTION_CONFLICT');assert.equal(dispatched,0);
 const ok=await a.generate({card,messages:[],structuredOutput:spec});assert.equal(ok.structuredOutput.status,'valid');assert.deepEqual(ok.structuredOutput.value,{answer:7});assert.equal(dispatched,1);
});
