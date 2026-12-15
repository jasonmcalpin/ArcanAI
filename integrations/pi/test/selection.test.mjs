import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './helpers.mjs';
import { createIntegration } from '../src/integration.mjs';
import { validateConfiguration } from '../src/config.mjs';
import { digest, select } from '../src/selection.mjs';

test('schema-validated policy changes require no engine edits; unknown, stale and incompatible evidence remain visible', async()=>{
  const data=await fixture();validateConfiguration(data.config,data.catalog);
  const integration=createIntegration(data);
  const c=data.config.candidates[0],policy=data.config.policies[0];
  const caps={fixture:{instance:'fixture',plugin:'@arcanai/plugin-openai-compatible',model:'fixture',features:{text:{effective:'supported'},streaming:{effective:'supported'},cancellation:{effective:'supported'}},limits:{allocatedContext:4096,maxOutputTokens:128}}};
  const args={catalog:data.catalog,candidates:[c],policy,capabilities:caps,availability:{fixture:{status:'available',reason:'fixture inventory'}},now:Date.parse('2026-12-15T01:00:00Z')};
  assert.equal(select(args).selected,'fixture');
  policy.measurements[0].maximum=1;assert.equal(select(args).selected,null);
  policy.measurements[0].maximum=50;policy.measurements[0].pointer='/evidence/0/measurements/0/metrics/costUsd';
  const unknown=select(args);assert.equal(unknown.selected,null);assert.equal(unknown.candidates[0].metrics.latency.value,null);
  policy.measurements=[];policy.preferences=[];policy.maxEvidenceAgeMs=0;assert.ok(select(args).candidates[0].rejected.some(r=>r.code==='evidence-stale'));
  policy.maxEvidenceAgeMs=86400000;c.modelRevision='wrong';assert.ok(select(args).candidates[0].rejected.some(r=>r.code==='model-identity-mismatch'));
  c.modelRevision='fixture-revision';c.profileDigest='b'.repeat(64);assert.ok(select(args).candidates[0].rejected.some(r=>r.code==='profile-mismatch'));
  c.profileDigest=digest(data.catalog.profiles[0]);args.availability.fixture.status='unknown';assert.ok(select(args).candidates[0].rejected.some(r=>r.code==='runtime-unknown'));
  assert.equal(integration.models().length,1);
});

test('unknown capability is distinct from unsupported; missing prices are never free',async()=>{
  const data=await fixture();const c=data.config.candidates[0],p=data.config.policies[0];p.measurements=[];p.preferences=[];
  p.costRules=[{id:'budget',basis:'estimatedCost',taskCostIds:['unmeasured'],currency:'USD',unavailable:'reject',maximum:1}];
  const result=select({catalog:data.catalog,candidates:[c],policy:p,capabilities:{fixture:{model:'fixture',plugin:'@arcanai/plugin-openai-compatible',instance:'fixture',features:{text:{effective:'unknown'},streaming:{effective:'unsupported'}},limits:{}}},availability:{fixture:{status:'available'}},now:Date.parse('2026-12-15T01:00:00Z')});
  assert.equal(result.selected,null);assert.equal(result.candidates[0].metrics.budget.value,null);
  assert.ok(result.candidates[0].rejected.some(r=>r.code==='capability-unknown'));assert.ok(result.candidates[0].rejected.some(r=>r.code==='capability-unsupported'));
});

test('invalid definitions and unsafe registration fail visibly',async()=>{
  const data=await fixture();data.config.policies[0].preferences[0].measurement='absent';assert.throws(()=>validateConfiguration(data.config,data.catalog),/unknown measurement/);
  data.config.policies[0].preferences=[];data.config.instances[0].endpoint='https://secret:password@example.com';assert.throws(()=>createIntegration(data),/inline credentials/);
});

test('incomplete qualification ratios remain unmeasured and WP5 intervals require exact condition identity',async()=>{
  const {measurement}=await import('../src/evidence.mjs');const data=await fixture();const p=data.catalog.profiles[0];
  const rule={id:'quality',dimension:'reliability',pointer:'/currentQualification/testCollections/0/qualification/requiredRatios/0'};
  assert.equal(measurement(p,data.catalog,rule).value,1);
  p.currentQualification.testCollections[0].qualification.completeRequiredCoverage=false;
  assert.equal(measurement(p,data.catalog,rule).value,null);
  p.protocol.profileId='fixture-protocol';p.execution.declaredHardware={machine:'synthetic'};
  const condition={model:{id:p.model.modelId,revision:p.model.revision,quantization:p.execution.dtype,adapter:{compatibilityProfileId:p.protocol.profileId}},runtime:Object.fromEntries(['engine','engineVersion','configurationId','context','accelerator'].map(k=>[k,p.execution[k]])),dependency:{arcanai:'fixture-sdk'},budget:128};
  condition.runtime.hardware={machine:'synthetic'};
  p.evaluation.executionDependency='fixture-sdk';
  const c={condition,conditionDigest:digest(condition),publishedJobs:1,plannedJobs:1,strata:[{id:'fixture',planned:4,measured:4,unmeasured:0,confidenceInterval:{lower:0.5,upper:1}}]};
  data.catalog.reliability=[{id:'study',studyDigest:'a'.repeat(64),interpretation:'Synthetic finite-frame interval only',conditions:[c]}];
  const selector={id:'lower',dimension:'reliability',source:'reliability-study',studyId:'study',conditionDigest:c.conditionDigest,stratumId:'fixture',pointer:'/confidenceInterval/lower'};
  assert.equal(measurement(p,data.catalog,selector).value,0.5);
  const saved=condition.runtime.engineVersion;delete condition.runtime.engineVersion;c.conditionDigest=digest(condition);selector.conditionDigest=c.conditionDigest;assert.equal(measurement(p,data.catalog,selector).value,null);condition.runtime.engineVersion=saved;c.conditionDigest=digest(condition);selector.conditionDigest=c.conditionDigest;
  p.execution.context=8192;assert.equal(measurement(p,data.catalog,selector).value,null);
});
