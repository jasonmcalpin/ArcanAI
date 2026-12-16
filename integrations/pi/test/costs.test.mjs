import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateCost, taskCost } from '../src/costs.mjs';
import { accounting } from '../src/accounting.mjs';
import { fixture } from './helpers.mjs';
import { digest, select } from '../src/selection.mjs';
import { validateConfiguration } from '../src/config.mjs';
const at=Date.parse('2026-12-15T00:00:00Z');
const provenance={source:'https://example.invalid/synthetic-prices',retrievedAt:'2026-12-15T00:00:00Z',effectiveFrom:'2026-12-01T00:00:00Z',effectiveUntil:null,notes:'Synthetic regression data, not real market pricing'};
const api={id:'fixture-api',revision:1,kind:'api',currency:'USD',provenance,apiRates:{inputPerMillion:2,outputPerMillion:4,cachedInputPerMillion:2,cacheWritePerMillion:2,requestMinimum:0}};

test('API estimates preserve missing usage, measured zeros, differential caching and explicit provenance',()=>{
  assert.equal(estimateCost(api,{inputTokens:1000,outputTokens:500}, {},at).amount,0.004);
  assert.equal(estimateCost(api,{inputTokens:0,outputTokens:0}, {},at).amount,0);
  assert.equal(estimateCost(api,{inputTokens:null,outputTokens:0}, {},at).amount,null);
  const differential={...api,apiRates:{...api.apiRates,cachedInputPerMillion:1}};
  assert.equal(estimateCost(differential,{inputTokens:10,outputTokens:1}, {},at).amount,null);
  assert.equal(estimateCost(differential,{inputTokens:10,outputTokens:1,cachedInputTokens:0,cacheWriteTokens:0}, {},at).amount,0.000024);
  assert.equal(estimateCost({...api,provenance:{...provenance,effectiveUntil:'2026-12-14T00:00:00Z'}},{inputTokens:1,outputTokens:1},{},at).amount,null);
});

test('subscriptions, local, self-hosted and unknown are independent conditions; no invented free execution',()=>{
  const base={id:'fixture',revision:1,currency:'USD',provenance};
  assert.equal(estimateCost({...base,kind:'subscription',subscription:{periodicCharge:20,period:'month',marginalRequestCharge:null,quota:'unknown'}},{},{},at).amount,null);
  assert.equal(estimateCost({...base,kind:'subscription',subscription:{periodicCharge:20,period:'month',marginalRequestCharge:0,quota:'sourced included request'}},{},{},at).amount,0);
  for(const kind of ['local','self-hosted']) {
    const snapshot={...base,kind,resources:[{metric:'energy',unit:'kWh',ratePerUnit:0.1}]};
    assert.equal(estimateCost(snapshot,{inputTokens:100,outputTokens:20},{},at).amount,null);
    assert.equal(estimateCost(snapshot,{}, {energy:{value:2,unit:'kWh'}},at).amount,0.2);
    assert.equal(estimateCost(snapshot,{}, {energy:{value:2,unit:'seconds'}},at).amount,null);
  }
  assert.equal(estimateCost({...base,kind:'unknown'},{inputTokens:1,outputTokens:1},{},at).amount,null);
});

test('task costs include failed attempts, preserve estimates versus reported charges, and reject incomplete coverage',async()=>{
  const data=await fixture();const profile=data.catalog.profiles[0];
  const make=(id,status,estimated,reported)=>({id,status,measuredUsage:{inputTokens:10,outputTokens:2,cachedInputTokens:null,cacheWriteTokens:null,reasoningTokens:null},estimatedCost:{amount:estimated,currency:'USD',pricingId:api.id,pricingRevision:1,pricingDigest:digest(api),formula:'fixture',limitations:['Synthetic observation']},reportedCharge:{amount:reported,currency:'USD',source:'synthetic invoice',observedAt:provenance.retrievedAt}});
  const task={schemaVersion:1,id:'task-fixture',profileId:profile.id,task:{id:'test',revision:'1',scope:'task',complete:true},sources:[{artifact:profile.evidence[0].artifact,sha256:profile.evidence[0].artifactSha256}],attempts:[make('failed','failure',0.2,0.3),make('success','success',0.1,0.15)]};
  assert.ok(Math.abs(taskCost(task).amount-0.3)<1e-10);assert.ok(Math.abs(taskCost(task,'reportedCharge').amount-0.45)<1e-10);
  validateConfiguration(data.config,data.catalog,{schemaVersion:1,snapshots:[api]},[task]);
  const p=data.config.policies[0];p.costRules=[{id:'cost',basis:'reportedCharge',taskCostIds:[task.id],currency:'USD',maximum:0.4,unavailable:'reject'}];p.preferences=[{measurement:'cost',direction:'minimize'}];
  const result=select({catalog:data.catalog,candidates:data.config.candidates,policy:p,taskCosts:[task],capabilities:{},availability:{},now:at});
  assert.ok(result.candidates[0].rejected.some(r=>r.code==='recorded-task-budget'));
  task.attempts[0].estimatedCost.amount=null;assert.equal(taskCost(task).amount,null);
  task.task.complete=false;assert.equal(taskCost(task,'reportedCharge').amount,null);
});

test('Pi placeholders never feed cost estimates; compaction requires measured totals and cache paths fail closed',()=>{
  const partial=accounting({usage:{outputTokens:1}},api);assert.equal(partial.exact.inputTokens,null);assert.equal(partial.cost,null);assert.ok(partial.problems.length);
  const complete=accounting({usage:{inputTokens:10,outputTokens:2,totalTokens:12,cachedInputTokens:0}},api);
  assert.equal(complete.usage.totalTokens,12);assert.equal(complete.exact.cacheWriteTokens,null);assert.equal(complete.exact.cachedInputTokens,0);
  assert.equal(complete.cost,0.000028);assert.ok(complete.placeholders.includes('cost-breakdown'));
  assert.ok(accounting({usage:{inputTokens:10,outputTokens:2,cachedInputTokens:1}},api).problems.some(p=>p.includes('active caching')));
  assert.ok(accounting({usage:{inputTokens:10,outputTokens:2}},api,[{role:'assistant',usage:{cacheRead:1}}]).problems.length);
});

test('non-USD estimates retain their currency and never masquerade as Pi USD pricing',()=>{
 const result=accounting({usage:{inputTokens:10,outputTokens:2,cachedInputTokens:0}},{...api,currency:'EUR'});
 assert.equal(result.estimatedCost.currency,'EUR');assert.equal(result.estimatedCost.amount,0.000028);
 assert.equal(result.cost,null);assert.equal(result.usage.cost.total,0);assert.ok(result.placeholders.includes('cost'));
 assert.deepEqual(result.reportedCharge,{amount:null,currency:null,source:null});
});

test('consumer policy can prefer comparable measured task costs across independently configured candidates',async()=>{
 const data=await fixture();const p=data.catalog.profiles[0],other=structuredClone(p);other.id='second-profile';other.evidence[0].measurements[0].metrics.firstVisibleMs=1;data.catalog.profiles.push(other);
 const c=structuredClone(data.config.candidates[0]);c.id='second';c.profileId=other.id;c.profileDigest=digest(other);data.config.candidates.push(c);data.config.catalogDigest=digest(data.catalog);
 const make=(id,profileId,amount)=>({schemaVersion:1,id,profileId,task:{id:'same-task',revision:'1',scope:'task',complete:true},sources:[{artifact:'fixture-run.json',sha256:'a'.repeat(64)}],attempts:[{id:'one',status:'success',measuredUsage:{inputTokens:10,outputTokens:2,cachedInputTokens:null,cacheWriteTokens:null,reasoningTokens:null},estimatedCost:{amount:null,currency:'USD',pricingId:'unknown',pricingRevision:1,pricingDigest:'b'.repeat(64),formula:'unavailable',limitations:['No estimate']},reportedCharge:{amount,currency:'USD',source:'synthetic invoice',observedAt:provenance.retrievedAt}}]});
 const tasks=[make('a',p.id,0.1),make('b',other.id,0.3)],policy=data.config.policies[0];policy.costRules=[{id:'cost',basis:'reportedCharge',taskCostIds:['a','b'],currency:'USD',unavailable:'reject',maximum:1}];policy.preferences=[{measurement:'cost',direction:'minimize'}];
 validateConfiguration(data.config,data.catalog,undefined,tasks);
 const view={instance:'fixture',plugin:'@arcanai/plugin-openai-compatible',model:'fixture',features:Object.fromEntries(['text','streaming','cancellation'].map(k=>[k,{effective:'supported'}])),limits:{allocatedContext:4096,maxOutputTokens:128}};
 const args={catalog:data.catalog,candidates:data.config.candidates,policy,taskCosts:tasks,capabilities:{fixture:view,second:view},availability:{fixture:{status:'available'},second:{status:'available'}},now:at};
 assert.equal(select(args).selected,'fixture');policy.preferences=[{measurement:'latency',direction:'minimize'}];assert.equal(select(args).selected,'second');
 tasks[1].task.revision='different';assert.throws(()=>validateConfiguration(data.config,data.catalog,undefined,tasks),/incompatible task/);
});

test('failed and ambiguous executions retain partial usage without inventing a complete request price',()=>{
 const r=accounting({status:'error',usage:{inputTokens:10,outputTokens:2}},api);
 assert.equal(r.exact.inputTokens,10);assert.equal(r.estimatedCost.amount,null);assert.equal(r.reportedCharge.amount,null);
});

test('versioned example pricing and observed-task budgets load without treating missing charges as free',async()=>{
 const {loadConfiguration}=await import('../src/config.mjs');const {fileURLToPath}=await import('node:url');
 const data=await loadConfiguration(fileURLToPath(new URL('../examples/cost-config.json',import.meta.url)));
 assert.equal(data.pricing.snapshots.length,5);assert.equal(taskCost(data.taskCosts[0],'reportedCharge').amount,null);
 assert.equal(taskCost(data.taskCosts[0],'estimatedCost').amount,0.000028);
});
