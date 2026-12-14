import test from 'node:test';import assert from 'node:assert/strict';
import {createArcanAI}from'../../../dist/src/index.js';import{anthropicMessagesPlugin}from'../dist/index.js';
test('Messages native limits reject rather than removing constraints',async()=>{
 let calls=0;const a=createArcanAI();a.register({id:'x',plugin:anthropicMessagesPlugin({apiKey:'fixture',fetch:async()=>{calls++;throw Error('unexpected dispatch');}}),capabilityEvidence:['model','runtime'].map(scope=>({schemaVersion:'1',scope,source:'model-declared',model:'model',features:{jsonSchema:'supported'}}))});
 const card={schemaVersion:'1.0',id:'x',execution:{plugin:'@arcanai/plugin-anthropic',instance:'x',model:'model'}};
 const r=await a.generate({card,messages:[],structuredOutput:{mode:'native-schema',schema:{type:'object',properties:{count:{type:'integer',minimum:1}},required:['count'],additionalProperties:false}}});assert.equal(r.error.code,'OUTPUT_SCHEMA_UNSUPPORTED');assert.equal(r.error.category,'unsupported');assert.equal(calls,0);
});
