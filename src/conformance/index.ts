import manifest from './cases.json' with { type: 'json' };
import { createArcanAI } from '../core.js';
import { discoverCapabilities } from '../capabilities.js';
import type { CapabilityName, GenerateRequest, GenerateResult, PluginInstance, ExecutionEvent } from '../types.js';

export type ConformanceStatus='passed'|'failed'|'unsupported'|'not-evaluated'|'blocked'|'not-applicable';
export interface ConformanceCase {
  id:string; capability:CapabilityName; status?:string; text?:string; reasoning?:string;
  structuredOutput?:GenerateRequest['structuredOutput'];structuredStatus?:string;outputStatus?:string;refusal?:string;
  calls?:number; errorCode?:string; outputTokens?:number; captureReasoning?:boolean;
  dispatch?:boolean; recover?:boolean; evaluation?:string;
}
export interface ConformanceBinding {
  instance:PluginInstance;
  notApplicable?:string;
  settle?():void|Promise<void>;
  /** Provider options only: no ability to change shared expected outcomes. */
  providerOptions?:GenerateRequest['providerOptions'];
  /** Assert serialization/resource cleanup after terminal handling; thrown errors fail the check. */
  verify?():void|Promise<void>;
  dispose?():void|Promise<void>;
}
export interface ConformanceHarness {
  plugin:string;
  model:string;
  environment:Record<string,string>;
  evidenceLevel:'deterministic-contract'|'provider-integration'|'live-provider';
  /** Only explicit selected checks run; live endpoints must not receive malformed fixture campaigns by default. */
  caseIds?:string[];
  bind(test:Readonly<ConformanceCase>):ConformanceBinding|Promise<ConformanceBinding>;
}
export interface ConformanceReport {
  schemaVersion:'1'; suiteRevision:string; plugin:string; model:string;
  evidenceLevel:ConformanceHarness['evidenceLevel']; environment:Record<string,string>;
  checks:Array<{id:string;capability:CapabilityName;status:ConformanceStatus;detail?:string;
    observations?:{status:string;finishReason?:string;eventTypes:string[];usage?:GenerateResult['usage'];timingFields:string[];structuredStatus?:string}} >;
}
function freezeDefinition<T>(value:T):Readonly<T>{if(value&&typeof value==='object'){for(const child of Object.values(value))freezeDefinition(child);Object.freeze(value);}return value;}
export const conformanceCases:readonly Readonly<ConformanceCase>[] = freezeDefinition(manifest.cases.map(x=>freezeDefinition(x as ConformanceCase)));
const check=(ok:unknown,message:string)=>{if(!ok)throw new Error(message);};
/** Adapter contract checks only. Never executes tool calls, scores models, retries, or probes implicitly. */
export async function runPluginConformance(harness:ConformanceHarness):Promise<ConformanceReport> {
  if(harness.caseIds?.some(id=>!conformanceCases.some(c=>c.id===id)))throw new TypeError('Unknown conformance case ID');
  const report:ConformanceReport={schemaVersion:'1',suiteRevision:manifest.revision,plugin:harness.plugin,model:harness.model,
    evidenceLevel:harness.evidenceLevel,environment:{...harness.environment},checks:[]};
  for(const scenario of conformanceCases) {
    const entry:ConformanceReport['checks'][number]={id:scenario.id,capability:scenario.capability,status:'not-evaluated'};
    report.checks.push(entry);
    if(harness.caseIds&&!harness.caseIds.includes(scenario.id)) {entry.detail='Not selected';continue;}
    let binding:ConformanceBinding|undefined;
    try {
      binding=await harness.bind(scenario);
      if(binding.instance.plugin.id!==harness.plugin)throw new Error('Harness plugin identity mismatch');
      const card={schemaVersion:'1.0' as const,id:'conformance',execution:{plugin:harness.plugin,instance:binding.instance.id,model:harness.model,options:{maxTokens:32}}};
      const view=discoverCapabilities(binding.instance,card);
      const support=view.features[scenario.capability].integration;
      if(support==='unsupported'){entry.status='unsupported';continue;}
      if(scenario.evaluation==='not-evaluated'||support==='unknown'){entry.detail='No applicable controlled fixture or integration support unknown';continue;}
      if(binding.notApplicable){entry.status='not-applicable';entry.detail=binding.notApplicable;continue;}
      if(scenario.id==='context-allocation'||scenario.id==='output-allocation') binding.instance={...binding.instance,
        capabilityEvidence:[{schemaVersion:'1',scope:'runtime',source:'runtime-observed',model:harness.model,
          limits:scenario.id==='context-allocation'?{allocatedContext:48}:{maxOutputTokens:16},reference:'controlled fixture allocation'}]};
      const engine=createArcanAI('off');engine.register(binding.instance);
      const controller=new AbortController();
      const request:GenerateRequest={card,messages:[{role:'user',content:'Controlled provider contract fixture'}],
        providerOptions:binding.providerOptions,signal:controller.signal,timers:{totalMs:2000,idleMs:1000,heartbeatMs:10}};
      if(scenario.id==='continuation'||scenario.id==='orphan-receipt')request.messages=scenario.id==='orphan-receipt'
        ?[{role:'tool',content:'orphan',toolCallId:'missing',toolName:'inspect'}]
        :[{role:'user',content:'inspect'}, {role:'assistant',content:'',toolCalls:[{id:'earlier-a',name:'inspect',arguments:{key:'A'}},{id:'earlier-b',name:'inspect',arguments:{key:'B'}}]},
          {role:'tool',content:'successful receipt',toolCallId:'earlier-a',toolName:'inspect'},
          {role:'tool',content:'denied receipt',toolCallId:'earlier-b',toolName:'inspect'}];
      if(scenario.captureReasoning===false)request.captureReasoning=false;
      if(scenario.id==='context-allocation')request.context={preparedInputTokens:32,reservedOutputTokens:32};
      if(scenario.id==='unsupported-requirement')request.requiredCapabilities=['imageOutput'];
      if(scenario.id==='pre-cancel')controller.abort();
      if(scenario.id==='idle-timeout')request.timers={heartbeatMs:5,idleMs:25,totalMs:1000};
      if(scenario.id==='total-timeout')request.timers={heartbeatMs:5,totalMs:25,idleMs:1000};
      if(scenario.id==='text-limit')request.limits={maxOutputBytes:4};
      if(scenario.id==='call-limit')request.limits={maxToolCalls:1};
      if(scenario.id==='unknown-option')request.providerOptions={arcanai_unsupported_fixture_option:true};
      if(scenario.structuredOutput)request.structuredOutput=structuredClone(scenario.structuredOutput);
      const events:ExecutionEvent[]=[];
      for await(const event of engine.stream(request)) {
        events.push(event);
        if(scenario.id==='stream-cancel'&&event.type==='text-delta')controller.abort();
      }
      const terminals=events.filter((e):e is Extract<ExecutionEvent,{type:'completed'|'failed'}>=>e.type==='completed'||e.type==='failed');
      check(terminals.length===1&&events.at(-1)===terminals[0],'Expected exactly one final terminal event');
      const result=terminals[0]!.result;
      entry.observations={status:result.status,...(result.finishReason?{finishReason:result.finishReason}:{}),
        eventTypes:events.filter(e=>e.type!=='heartbeat').map(e=>e.type),...(result.usage?{usage:result.usage}:{}),timingFields:Object.keys(result.timings??{}).sort(),...(result.structuredOutput?{structuredStatus:result.structuredOutput.status}:{})};
      check(result.status===scenario.status,`Expected ${scenario.status}, received ${result.status}`);
      if(scenario.structuredStatus)check(result.structuredOutput?.status===scenario.structuredStatus,'Structured result classification differs');
      if(scenario.text!==undefined)check(result.text===scenario.text,'Visible text not preserved');
      if(scenario.reasoning!==undefined)check(result.reasoning===scenario.reasoning,'Reasoning text not preserved separately');
      if(scenario.captureReasoning===false)check(result.reasoning===undefined,'Retained private reasoning was not disabled');
      if(scenario.calls!==undefined) {
        check(result.toolCalls?.length===scenario.calls,'Native call count differs');
        check(new Set(result.toolCalls?.map(c=>c.id)).size===scenario.calls,'Duplicate originating IDs');
        check(result.toolCalls?.every((c,i)=>c.name==='inspect'&&c.arguments.key===String.fromCharCode(65+i)),'Native call ordering/arguments differ');
      }
      if(scenario.outputTokens!==undefined)check(result.usage?.outputTokens===scenario.outputTokens,'Reported generated usage differs');
      if(scenario.errorCode)check(result.error?.code===scenario.errorCode,'Failure classification differs');
      if(scenario.id==='stream-parity') {
        const collected=await engine.generate(request);check(collected.text===result.text&&collected.status===result.status,'Stream/generate outcomes differ');
      }
      await binding.settle?.();
      if(scenario.recover) {
        const recovered=await engine.generate({...request,signal:undefined,limits:undefined,timers:{totalMs:2000,idleMs:1000}});
        check(recovered.status==='success','Subsequent generation failed after cancellation/limit/timeout');
      }
      await binding.verify?.();entry.status='passed';
    } catch(error) {
      entry.status=binding?'failed':'blocked';
      // Harness details are trusted developer evidence; do not serialize transport bodies or Error objects.
      entry.detail=error instanceof Error?error.message.slice(0,512):'Conformance check failed';
    } finally {
      try{await binding?.dispose?.();}catch{entry.status='failed';entry.detail='Harness resource disposal failed';}
    }
  }
  return report;
}
