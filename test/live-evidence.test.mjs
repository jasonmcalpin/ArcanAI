import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createArcanAI} from '../dist/src/index.js';

test('current execution guards preserve successful retained live observations (normalization replay, not live inference)',async()=>{
 const root=new URL('../docs/conformance/live-mini-2026-12-13-capabilities/',import.meta.url);
 let observations=0;
 for(const directory of await readdir(root,{withFileTypes:true})) {
  if(!directory.isDirectory())continue;
  const report=JSON.parse(await readFile(new URL(directory.name+'/live-thinking-smoke.json',root),'utf8'));
  for(const generation of report.generations.filter(g=>g.result.status==='success')) {
   const retained=generation.result;const engine=createArcanAI('off');
   engine.register({id:'replay',plugin:{id:'fixture/replay',async *stream(){
    if(retained.reasoning)yield {type:'reasoning-delta',text:retained.reasoning};
    if(retained.text)yield {type:'text-delta',text:retained.text};
    for(const toolCall of retained.toolCalls??[])yield {type:'tool-call',toolCall};
    yield {type:'completed',finishReason:retained.finishReason,usage:retained.usage,timings:retained.timings?.provider,providerMetadata:retained.providerMetadata};
   }}});
   const current=await engine.generate({card:{schemaVersion:'1.0',id:'replay',execution:{plugin:'fixture/replay',instance:'replay',model:report.model}},messages:[]});
   assert.equal(current.status,'success');
   for(const key of ['text','reasoning','toolCalls','finishReason','usage','providerMetadata'])assert.deepEqual(current[key],retained[key]);
   observations++;
  }
 }
 assert.equal(observations,8);
});
