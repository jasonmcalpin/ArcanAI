/** Opt-in local integration smoke. No service lifecycle or tools are executed by this script. */
import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { sourceProvenance } from './source-provenance.mjs';
import { createArcanAI } from '../dist/src/index.js';
import { openAICompatiblePlugin, inspectOpenAICompatibleRuntime, countLlamaCppInputTokens } from '../plugins/openai-compatible/dist/index.js';

export async function verifyLocalProvider(profilePath,outputPath) {
 const profile=JSON.parse(await readFile(profilePath,'utf8'));
 const url=new URL(profile.endpoint);
 if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.username||url.password||url.pathname!=='/v1/'||url.search||url.hash)throw Error('Explicit loopback /v1/ profile required');
 const config={baseUrl:profile.endpoint,fetch:(input,init)=>fetch(input,{...init,redirect:'error'})};
 const inspection=await inspectOpenAICompatibleRuntime(config,profile.model,AbortSignal.timeout(30000),'llama-cpp');
 if(inspection.attributes.context!==profile.context)throw Error('Allocated context differs from profile');
 const report={schemaVersion:'1',suiteRevision:'provider-live-smoke-v1',plugin:'@arcanai/plugin-openai-compatible',model:profile.model,evidenceLevel:'live-provider',
 environment:{node:process.version,...await sourceProvenance(),runtimeBuild:String(inspection.attributes.runtimeBuild),profileSha256:createHash('sha256').update(await readFile(profilePath)).digest('hex')},checks:[],inspection,generations:[]};
 const helperProbeTokens=await countLlamaCppInputTokens(config,{model:profile.model,messages:[{role:'user',content:'Readiness token-count probe'}],options:{maxTokens:32},providerOptions:{}},AbortSignal.timeout(30000));
 report.helperProbe={preparedInputTokens:helperProbeTokens,source:'server apply-template/tokenize'};
 const engine=createArcanAI('off');engine.register({id:'live',plugin:openAICompatiblePlugin({...config,captureFailurePayloads:true}),
 capabilityEvidence:[{schemaVersion:'1',scope:'runtime',source:'runtime-observed',model:profile.model,features:{runtimeInspection:'supported',tokenCounting:'supported'},limits:{allocatedContext:inspection.attributes.context},reference:'/models,/props,/apply-template,/tokenize'}]});
 const card={schemaVersion:'1.0',id:'live-conformance',execution:{plugin:report.plugin,instance:'live',model:profile.model,options:{maxTokens:profile.inference.thinking?1024:256,temperature:0,topP:1}}};
 const save=()=>writeFile(outputPath,JSON.stringify(report,null,2)+'\n');
 async function generation(id,messages,providerOptions={},cancel=false) {
  const controller=new AbortController();
  const prepared={model:profile.model,messages,options:card.execution.options,providerOptions};
  const countStart=performance.now();const inputTokens=await countLlamaCppInputTokens(config,prepared,AbortSignal.timeout(30000));
  const preflightMs=performance.now()-countStart;
  const request={card,messages,providerOptions,requiredCapabilities:['tokenCounting','runtimeInspection'],signal:controller.signal,context:{preparedInputTokens:inputTokens,reservedOutputTokens:card.execution.options.maxTokens},timers:{idleMs:120000,totalMs:600000,heartbeatMs:1000}};
  const events=[];let result;
  for await(const event of engine.stream(request)) {
   events.push(event.type);
   if(cancel&&(event.type==='text-delta'||event.type==='reasoning-delta'||event.type==='tool-call-delta'))controller.abort();
   if(event.type==='completed'||event.type==='failed')result=event.result;
  }
  report.generations.push({id,preparedInputTokens:inputTokens,preflightMs,reservedOutputTokens:card.execution.options.maxTokens,eventTypes:events,result});
  report.checks.push({id,capability:cancel?'cancellation':'text',status:result?.status===(cancel?'cancelled':'success')?'passed':'failed',
    observations:{status:result?.status??'missing',eventTypes:events,usage:result?.usage,timingFields:Object.keys(result?.timings??{})}});
  await save();return result;
 }
 const simple=[{role:'user',content:'Reply with the short word READY.'}];
 await generation('text',simple);
 await generation('cancel-during-generation',[{role:'user',content:'List integers from 1 to 500, one per line.'}],{},true);
 await new Promise(resolve=>setTimeout(resolve,200));
 await generation('recovery',simple);
 const tools=[{type:'function',function:{name:'inspect',description:'Controlled fixture inspection; the host supplies receipts.',parameters:{type:'object',properties:{key:{type:'string',enum:['A','B']}},required:['key'],additionalProperties:false}}}];
 const messages=[{role:'user',content:'Request two independent inspect calls in the same assistant response: one for key A and one for key B. Do not answer their results yourself.'}];
 const batch=await generation('native-calls',messages,{tools,tool_choice:'required'});
 const calls=batch?.toolCalls??[];
 report.checks.push({id:'native-batch-observation',capability:'toolCallBatches',status:calls.length>=2?'passed':'not-evaluated',...(calls.length>=2?{}:{detail:'Model did not emit a batch under this allocation; not an adapter conformance failure'})});
 if(calls.length) {
  await generation('receipt-continuation',[...messages,{role:'assistant',content:batch.text??'',toolCalls:calls},...calls.map((call,index)=>({role:'tool',toolCallId:call.id,toolName:call.name,content:JSON.stringify(index===0?{ok:true,key:call.arguments.key,value:'fixture'}:{ok:false,error:'controlled denial'})})),{role:'user',content:'Summarize the supplied results in one sentence.'}],{tools});
 }else report.checks.push({id:'receipt-continuation',capability:'toolContinuation',status:'not-evaluated',detail:'No live native call available for continuation'});
 const reason=report.generations.some(g=>g.eventTypes.includes('reasoning-delta'));
 report.checks.push({id:'reasoning-observation',capability:'reasoning',status:reason?'passed':'not-evaluated',...(reason?{}:{detail:'Runtime did not emit a reasoning event'})});
 await save();
 if(report.checks.some(c=>c.status==='failed'))throw Error('Live integration check failed; partial report retained');
 console.log(JSON.stringify({model:profile.model,checks:report.checks.map(c=>[c.id,c.status])}));
 return report;
}
if(process.argv[1] && new URL(import.meta.url).pathname===process.argv[1]) {
 const args=process.argv.slice(2);if(args.length!==4||args[0]!=='--profile'||args[2]!=='--output')throw Error('Use --profile <runtime-profile.json> --output <new-report.json>');
 await verifyLocalProvider(args[1],args[3]);
}
