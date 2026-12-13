import test from 'node:test';
import assert from 'node:assert/strict';
import { runPluginConformance } from '../src/conformance/index.js';

test('shared suite detects a dishonest adapter and distinguishes blocked, unsupported and unselected',async()=>{
 const report=await runPluginConformance({plugin:'fixture',model:'fixture',environment:{kind:'controlled'},evidenceLevel:'deterministic-contract',caseIds:['text','reasoning','single-call','usage'],
 bind(scenario){
  if(scenario.id==='usage')throw Error('Fixture intentionally unavailable');
  return {instance:{id:'test',plugin:{id:'fixture',descriptor:{schemaVersion:'1',features:{text:'supported',reasoning:'unsupported',toolCalls:'unknown'}},async execute(){return {text:'incorrect fixture output'};}}}};
 }});
 assert.equal(report.checks.find(x=>x.id==='text')?.status,'failed');
 assert.equal(report.checks.find(x=>x.id==='reasoning')?.status,'unsupported');
 assert.equal(report.checks.find(x=>x.id==='single-call')?.status,'not-evaluated');
 assert.equal(report.checks.find(x=>x.id==='usage')?.status,'blocked');
 assert.equal(report.checks.find(x=>x.id==='malformed')?.status,'not-evaluated');
});

test('public conformance runner rejects unknown selection and reports cleanup failures',async()=>{
 const harness={plugin:'fixture',model:'fixture',environment:{},evidenceLevel:'deterministic-contract' as const,caseIds:['text'],bind(){return {instance:{id:'test',plugin:{id:'fixture',descriptor:{schemaVersion:'1' as const,features:{text:'supported' as const}},async execute(){return {text:'hello world'};}}},dispose(){throw Error('cleanup failed');}};}};
 assert.equal((await runPluginConformance(harness)).checks.find(c=>c.id==='text')?.status,'failed');
 await assert.rejects(runPluginConformance({...harness,caseIds:['unknown']}),/Unknown/);
});
