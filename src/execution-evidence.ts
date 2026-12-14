import {validateProviderOptions} from './cards.js';
import type {ExecutionLimits,ExecutionStatus,GenerateResult,GenerationUsage,JsonRecord,
  PluginFailureEvidence,PluginStreamEvent,ProviderTimings,ToolCall} from './types.js';

/** Bounded capture shared by success, cancellation, provider error and host limits. */
export class ExecutionEvidence {
  private readonly text: string[]=[];
  private readonly refusals:string[]=[];
  private outputStatus:GenerateResult["outputStatus"];
  private readonly reasoning: string[]=[];
  private readonly calls: ToolCall[]=[];
  private readonly ids=new Set<string>();
  private readonly deltaIndices=new Set<number>();
  private readonly encoder=new TextEncoder();
  private outputBytes=0;
  private toolArgumentBytes=0;
  private toolDeltaBytes=0;
  private reasoningBytes=0;
  private preparedMs: number | undefined;
  private firstReasoningMs: number | undefined;
  private firstVisibleMs: number | undefined;
  private firstToolCallMs: number | undefined;
  private completionMs: number | undefined;
  private finishReason: string | undefined;
  private usage: GenerationUsage | undefined;
  private provider: ProviderTimings | undefined;
  private metadata: JsonRecord | undefined;
  constructor(private readonly executionId: string,private readonly limits: ExecutionLimits,
    private readonly started: number,private readonly captureReasoning=true) {}
  private elapsed(){return performance.now()-this.started;}
  prepared(){this.preparedMs=this.elapsed();}
  reserveCallIds(ids: readonly string[]){for(const id of ids)this.ids.add(id);}
  private reject(code: string,message: string): never {throw Object.assign(new Error(message),{code});}
  observe(part: PluginStreamEvent): void {
    if(!part||typeof part!=='object')this.reject('INVALID_RESPONSE','Plugin event must be an object');
    if(part.type==='progress'&&part.message!==undefined&&typeof part.message!=='string')
      this.reject('INVALID_RESPONSE','Plugin progress messages must be strings');
    if((part.type==='text-delta'||part.type==='reasoning-delta'||part.type==='refusal-delta')&&typeof part.text!=='string')
      this.reject('INVALID_RESPONSE','Plugin output deltas must contain strings');
    if(part.type==='text-delta') {
      if(!part.text)return;
      this.firstVisibleMs??=this.elapsed();
      const bytes=this.encoder.encode(part.text).byteLength;
      if(this.outputBytes+bytes>this.limits.maxOutputBytes!)this.reject('OUTPUT_LIMIT','Streamed text exceeds the host capture limit');
      this.outputBytes+=bytes;this.text.push(part.text);
    } else if(part.type==='refusal-delta') {
      const bytes=this.encoder.encode(part.text).byteLength;
      if(this.outputBytes+bytes>this.limits.maxOutputBytes!)this.reject('OUTPUT_LIMIT','Refusal exceeds host capture limit');
      this.outputBytes+=bytes;this.refusals.push(part.text);
    } else if(part.type==='reasoning-delta') {
      if(!part.text)return;
      this.firstReasoningMs??=this.elapsed();
      const bytes=this.encoder.encode(part.text).byteLength;
      if(this.reasoningBytes+bytes>this.limits.maxReasoningBytes!)this.reject('REASONING_LIMIT','Streamed reasoning exceeds the host capture limit');
      this.reasoningBytes+=bytes;if(this.captureReasoning)this.reasoning.push(part.text);
    } else if(part.type==='tool-call-delta') {
      if(!Number.isSafeInteger(part.delta.index)||part.delta.index<0)this.reject('INVALID_TOOL_CALL','Invalid tool-call delta index');
      for(const key of ['id','name','argumentsDelta'] as const) {
        const value=part.delta[key];
        if(value!==undefined&&typeof value!=='string')this.reject('INVALID_TOOL_CALL','Invalid tool-call fragment');
        if(value!==undefined)this.toolDeltaBytes+=this.encoder.encode(value).byteLength;
      }
      if(this.toolDeltaBytes>this.limits.maxToolArgumentBytes!)this.reject('TOOL_ARGUMENT_LIMIT','Streamed tool arguments exceed the host capture limit');
      this.deltaIndices.add(part.delta.index);
      if(this.deltaIndices.size>this.limits.maxToolCalls!)this.reject('TOOL_CALL_LIMIT','Tool calls exceed the host capture limit');
      this.firstToolCallMs??=this.elapsed();
    } else if(part.type==='tool-call') {
      const call=part.toolCall;
      if(!call||typeof call.id!=='string'||!call.id.trim()||call.id!==call.id.trim()||/[\x00-\x1f\x7f]/.test(call.id)||call.id.length>256||this.ids.has(call.id)
        ||typeof call.name!=='string'||!call.name.trim()||!call.arguments||typeof call.arguments!=='object'||Array.isArray(call.arguments))this.reject('INVALID_TOOL_CALL','Malformed or duplicate tool-call identifier');
      validateProviderOptions(call.arguments,'toolCall.arguments');
      if(this.calls.length>=this.limits.maxToolCalls!)this.reject('TOOL_CALL_LIMIT','Tool calls exceed the host capture limit');
      const bytes=this.encoder.encode(JSON.stringify(call)).byteLength;
      if(this.toolArgumentBytes+bytes>this.limits.maxToolArgumentBytes!)this.reject('TOOL_ARGUMENT_LIMIT','Tool arguments exceed the host capture limit');
      this.firstToolCallMs??=this.elapsed();this.toolArgumentBytes+=bytes;this.ids.add(call.id);this.calls.push(structuredClone(call));
    } else if(part.type==='completed') {
      this.completionMs=this.elapsed();this.providerFields(part);
    }
  }
  private providerFields(part: PluginFailureEvidence): void {
    if(part.finishReason!==undefined) {
      if(typeof part.finishReason!=='string')this.reject('INVALID_RESPONSE','Provider termination reason must be a string');
      this.finishReason=part.finishReason;
    }
    if(part.outputStatus!==undefined){if(!['complete','incomplete','refused'].includes(part.outputStatus))this.reject('INVALID_RESPONSE','Invalid normalized output status');this.outputStatus=part.outputStatus;}
    if(part.usage!==undefined) {
      if(!part.usage||typeof part.usage!=='object'||Array.isArray(part.usage))this.reject('INVALID_USAGE','Provider usage must be an object');
      const usage: GenerationUsage={};
      for(const key of ['inputTokens','outputTokens','totalTokens','cachedInputTokens','reasoningTokens','visibleOutputTokens'] as const) {
        const value=part.usage[key];if(value===undefined)continue;
        if(!Number.isSafeInteger(value)||value<0)this.reject('INVALID_USAGE','Provider usage must contain nonnegative integer counts');
        usage[key]=value;
      }
      if(usage.outputTokens!==undefined&&[usage.reasoningTokens,usage.visibleOutputTokens].some(n=>n!==undefined&&n>usage.outputTokens!))this.reject('INVALID_USAGE','Reported split exceeds aggregate output usage');
      if(usage.outputTokens!==undefined&&usage.reasoningTokens!==undefined&&usage.visibleOutputTokens!==undefined&&
        usage.reasoningTokens+usage.visibleOutputTokens>usage.outputTokens)this.reject('INVALID_USAGE','Reported token splits exceed aggregate output');
      this.usage=usage;
    }
    if(part.timings!==undefined) {
      if(!part.timings||typeof part.timings!=='object'||Array.isArray(part.timings))this.reject('INVALID_TIMINGS','Provider timings must be an object');
      const timings: ProviderTimings={};
      for(const key of ['inputProcessingMs','outputGenerationMs','outputTokensPerSecond'] as const) {
        const value=part.timings[key];if(value===undefined)continue;
        if(!Number.isFinite(value)||value<0)this.reject('INVALID_TIMINGS','Provider timings must be finite and nonnegative');
        timings[key]=value;
      }
      this.provider=timings;
    }
    if(part.providerMetadata!==undefined)this.metadata=structuredClone(validateProviderOptions(part.providerMetadata,'providerMetadata'));
  }
  failure(error: unknown): void {
    if(error&&typeof error==='object'&&'partial' in error&&error.partial&&typeof error.partial==='object') {
      try{this.providerFields(error.partial as PluginFailureEvidence);}catch{/* Invalid diagnostics must not replace the actual failure. */}
    }
  }
  result(status: ExecutionStatus,error?: GenerateResult['error']): GenerateResult {
    const totalMs=this.elapsed();
    return structuredClone({executionId:this.executionId,status,
      ...(status==='success'||this.text.length?{text:this.text.join('')} : {}),
      ...(this.refusals.length?{refusal:this.refusals.join('')} : {}),
      ...(this.outputStatus?{outputStatus:this.outputStatus}:{}),
      ...(this.reasoning.length?{reasoning:this.reasoning.join('')} : {}),
      ...(this.calls.length?{toolCalls:this.calls}:{}),
      ...(this.finishReason===undefined?{}:{finishReason:this.finishReason}),
      ...(this.usage?{usage:this.usage}:{}),...(this.metadata?{providerMetadata:this.metadata}:{}),
      timings:{requestPreparationMs:this.preparedMs??totalMs,totalMs,
        ...(this.firstReasoningMs===undefined?{}:{firstReasoningMs:this.firstReasoningMs}),
        ...(this.firstVisibleMs===undefined?{}:{firstVisibleMs:this.firstVisibleMs}),
        ...(this.firstToolCallMs===undefined?{}:{firstToolCallMs:this.firstToolCallMs}),
        ...(this.completionMs===undefined?{}:{completionMs:this.completionMs}),...(this.provider?{provider:this.provider}:{})},
      ...(error?{error}:{})});
  }
}
