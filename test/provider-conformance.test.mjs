import test from 'node:test';
import assert from 'node:assert/strict';
import { runPluginConformance } from '../dist/src/conformance/index.js';
import { fixtureHarness,fixtureProtocols } from '../scripts/conformance/drivers.mjs';
for(const protocol of fixtureProtocols)test(protocol+' satisfies shared applicable conformance checks',async()=>{
 const report=await runPluginConformance(fixtureHarness(protocol));
 assert.deepEqual(report.checks.filter(c=>c.status==='failed'||c.status==='blocked'),[]);
 assert.ok(report.checks.some(c=>c.status==='passed'));
 assert.deepEqual(await runPluginConformance(fixtureHarness(protocol)),report,'Controlled conformance projection is reproducible');
});

import { createArcanAI } from '../dist/src/index.js';
import { conformanceCases } from '../dist/src/conformance/index.js';
for(const protocol of fixtureProtocols.filter(x=>!['transformers','gemini'].includes(x)))test(protocol+' recovers on the same instance following a failed native batch',async()=>{
 const harness=fixtureHarness(protocol);
 const scenario={...conformanceCases.find(c=>c.id==='duplicate-call'),recover:true};
 const binding=await harness.bind(scenario);const engine=createArcanAI('off');engine.register(binding.instance);
 const card={schemaVersion:'1.0',id:'recovery',execution:{plugin:harness.plugin,instance:binding.instance.id,model:harness.model,options:{maxTokens:32}}};
 try {
  const failed=await engine.generate({card,messages:[]});assert.equal(failed.status,'error');
  const next=await engine.generate({card,messages:[]});assert.equal(next.status,'success');assert.equal(next.text,'hello world');
  await binding.verify?.();
 } finally {await binding.dispose?.();}
});
