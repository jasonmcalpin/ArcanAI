import descriptor from './descriptor.json' with {type:'json'};
import schemaPolicy from './structured-output-policy.json' with {type:'json'};
import { validatePluginDescriptor } from '../../../dist/src/capabilities.js';
import { ProviderError, sanitizeProviderError } from '../../../dist/src/errors.js';
import { sseLines } from '../../../dist/src/providers/sse.js';
import { rejectStructuredOutputConflict } from '../../../dist/src/structured-output/index.js';
import type { JsonRecord, Message, ModelPlugin, PluginExecutionRequest, GenerationUsage } from 'arcanai';

export interface GeminiPluginConfig {
  /** Trusted host credential. Never sourced from an execution card. */
  apiKey: string;
  /** Explicit trusted HTTPS API root, including API version. */
  baseUrl?: string;
  fetch?: typeof fetch;
}
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const fail=(code:string,message:string):never=>{throw new ProviderError(code,message);};
function text(message:Message):string {
  if(typeof message.content==='string')return message.content;
  if(message.content.some(p=>p.type!=='text'))fail('UNSUPPORTED_CONTENT','GenerateContent adapter supports text input only');
  return message.content.map(p=>p.type==='text'?p.text:'').join('');
}
function validateSchema(schema:JsonRecord):void {
  for(const key of Object.keys(schema))if(!schemaPolicy.keywords.includes(key))
    fail('OUTPUT_SCHEMA_UNSUPPORTED','GenerateContent does not support this schema keyword: '+key);
  for(const child of Object.values((schema.properties??{})as JsonRecord))validateSchema(child as JsonRecord);
  if(schema.items)validateSchema(schema.items as JsonRecord);
  for(const child of(schema.anyOf??[])as JsonRecord[])validateSchema(child);
}
function body(request:PluginExecutionRequest):JsonRecord {
  const structured=rejectStructuredOutputConflict(request,['responseMimeType','responseJsonSchema']);
  const options=request.providerOptions;
  for(const key of Object.keys(options))if(key!=='thinkingConfig')
    fail('UNSUPPORTED_OPTION','Unsupported GenerateContent option: '+key);
  if(options.thinkingConfig!==undefined) {
    const t=options.thinkingConfig;
    if(!object(t)||Object.keys(t).some(k=>!['includeThoughts','thinkingBudget','thinkingLevel'].includes(k))||
      (t.includeThoughts!==undefined&&typeof t.includeThoughts!=='boolean')||
      (t.thinkingBudget!==undefined&&(!Number.isSafeInteger(t.thinkingBudget)||(t.thinkingBudget as number)<-1))||
      (t.thinkingLevel!==undefined&&!['MINIMAL','LOW','MEDIUM','HIGH','XHIGH'].includes(String(t.thinkingLevel)))||
      (t.thinkingBudget!==undefined&&t.thinkingLevel!==undefined))
      fail('INVALID_OPTIONS','Invalid or conflicting GenerateContent thinkingConfig');
  }
  const system:string[]=[],contents:JsonRecord[]=[];
  let seenUser=false;
  for(const message of request.messages) {
    // Signed provider parts cannot be reconstructed from canonical text messages.
    if(message.role==='assistant'||message.role==='tool'||message.toolCalls?.length||message.toolCallId||message.toolName)
      fail('UNSUPPORTED_CAPABILITY','GenerateContent assistant/tool replay requires provider continuation state; start a fresh text request');
    if(message.role==='developer')fail('UNSUPPORTED_MESSAGE_ROLE','GenerateContent has no distinct developer role');
    if(message.role==='system') {
      if(seenUser)fail('UNSUPPORTED_MESSAGE_ROLE','System instructions must precede user inputs');
      system.push(text(message));
    } else {seenUser=true;contents.push({role:'user',parts:[{text:text(message)}]});}
  }
  if(!contents.length)fail('INVALID_OPTIONS','GenerateContent requires user input');
  if(structured?.mode==='native-schema')validateSchema(structured.schema!);
  return {contents,...(system.length?{systemInstruction:{parts:system.map(text=>({text}))}}:{}),generationConfig:{
    ...(request.options.maxTokens===undefined?{}:{maxOutputTokens:request.options.maxTokens}),
    ...(request.options.temperature===undefined?{}:{temperature:request.options.temperature}),
    ...(request.options.topP===undefined?{}:{topP:request.options.topP}),
    ...options,
    ...(structured&&structured.mode!=='prompted-json'?{responseMimeType:'application/json'}:{}),
    ...(structured?.mode==='native-schema'?{responseJsonSchema:structured.schema}:{}),
  }};
}
function usage(value:unknown):GenerationUsage|undefined {
  if(value===undefined)return;
  if(!object(value))fail('INVALID_RESPONSE','Malformed GenerateContent usage');
  const u=value as Record<string,unknown>,result:GenerationUsage={};
  for(const [source,target]of [['promptTokenCount','inputTokens'],['totalTokenCount','totalTokens'],
    ['cachedContentTokenCount','cachedInputTokens'],['thoughtsTokenCount','reasoningTokens'],
    ['candidatesTokenCount','visibleOutputTokens']]as const) {
    if(u[source]!==undefined){if(!Number.isSafeInteger(u[source])||(u[source]as number)<0)fail('INVALID_RESPONSE','Invalid GenerateContent token count');result[target]=u[source]as number;}
  }
  // Sum only explicitly reported components; absent reasoning usage is unknown, not zero.
  if(result.visibleOutputTokens!==undefined&&result.reasoningTokens!==undefined) {
    const sum=result.visibleOutputTokens+result.reasoningTokens;
    if(!Number.isSafeInteger(sum))fail('INVALID_RESPONSE','GenerateContent token count exceeds safe integer');
    result.outputTokens=sum;
  }
  return result;
}
/** Stateless text GenerateContent path. No SDK, server-side sessions, tool execution or automatic fallback. */
export function geminiGenerateContentPlugin(config:GeminiPluginConfig):ModelPlugin {
  if(!config.apiKey?.trim())fail('MISSING_CREDENTIAL','Gemini API key must be supplied by the trusted host');
  const base=new URL(config.baseUrl??'https://generativelanguage.googleapis.com/v1beta/');
  if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash||!base.pathname.endsWith('/'))
    fail('INVALID_ENDPOINT','GenerateContent requires a trusted HTTPS API root ending in /');
  const client=config.fetch??fetch;
  return {id:'@arcanai/plugin-gemini',descriptor:validatePluginDescriptor(descriptor),async *stream(request,ctx) {
    let finish:string|undefined,reported:GenerationUsage|undefined,modelVersion:string|undefined;
    try {
      if(!/^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/.test(request.model))fail('INVALID_OPTIONS','Expected an unqualified GenerateContent model identifier');
      const prepared=body(request);
      const endpoint=new URL('models/'+request.model+':streamGenerateContent?alt=sse',base);
      const response=await client(endpoint,{method:'POST',redirect:'error',signal:ctx.signal,
        headers:{'Content-Type':'application/json','x-goog-api-key':config.apiKey},body:JSON.stringify(prepared)});
      ctx.log('debug','provider responded',{httpStatus:response.status});
      if(!response.ok)fail('HTTP_'+response.status,'GenerateContent returned HTTP '+response.status);
      if(!response.body)fail('INVALID_RESPONSE','GenerateContent returned no stream body');
      let refused=false;
      for await(const line of sseLines(response.body!)) {
        if(ctx.signal.aborted)return;
        if(!line.startsWith('data:'))continue;
        let raw:unknown;
        try{raw=JSON.parse(line.slice(5).trim());}catch{fail('INVALID_RESPONSE','Invalid GenerateContent SSE JSON');}
        if(!object(raw))fail('INVALID_RESPONSE','GenerateContent event must be an object');
        const packet=raw as Record<string,unknown>;
        if(packet.error)fail('PROVIDER_ERROR','GenerateContent reported a protocol error');
        reported={...reported,...usage(packet.usageMetadata)};
        if(typeof packet.modelVersion==='string')modelVersion=packet.modelVersion.slice(0,256);
        if(object(packet.promptFeedback)&&typeof packet.promptFeedback.blockReason==='string') {
          if(finish)fail('INVALID_RESPONSE','Duplicate GenerateContent terminal outcome');
          finish=packet.promptFeedback.blockReason;refused=true;
          yield {type:'refusal-delta',text:'Blocked by provider: '+finish};
          continue;
        }
        if(!Array.isArray(packet.candidates)||packet.candidates.length>1) {
          if(packet.candidates===undefined&&packet.usageMetadata!==undefined)continue;
          fail('INVALID_RESPONSE','Expected one GenerateContent candidate');
        }
        for(const candidate of packet.candidates as unknown[]) {
          if(!object(candidate)||(candidate.index!==undefined&&candidate.index!==0))fail('INVALID_RESPONSE','Invalid GenerateContent candidate');
          if(finish)fail('INVALID_RESPONSE','Candidate follows GenerateContent terminal outcome');
          const c=candidate as Record<string,unknown>;
          if(c.content!==undefined) {
            if(!object(c.content)||!Array.isArray(c.content.parts))fail('INVALID_RESPONSE','Invalid GenerateContent content');
            for(const part of (c.content as {parts:unknown[]}).parts) {
              if(!object(part)||typeof part.text!=='string'||Object.keys(part).some(k=>!['text','thought','thoughtSignature'].includes(k))||
                (part.thought!==undefined&&typeof part.thought!=='boolean'))fail('UNSUPPORTED_CONTENT','Unsupported GenerateContent response part');
              const p=part as {text:string;thought?:boolean};
              yield p.thought?{type:'reasoning-delta',text:p.text}:{type:'text-delta',text:p.text};
              // thoughtSignature deliberately not exposed: this path cannot replay provider state.
            }
          }
          if(c.finishReason!==undefined) {
            if(typeof c.finishReason!=='string'||!c.finishReason||c.finishReason==='FINISH_REASON_UNSPECIFIED')fail('INVALID_RESPONSE','Invalid GenerateContent termination');
            finish=c.finishReason as string;
            refused=['SAFETY','RECITATION','BLOCKLIST','PROHIBITED_CONTENT','SPII','LANGUAGE'].includes(finish as string);
            if(refused)yield {type:'refusal-delta',text:'Blocked by provider: '+finish};
          }
        }
      }
      if(!finish)fail('STREAM_INCOMPLETE','GenerateContent disconnected without a finish reason');
      yield {type:'completed',finishReason:finish,outputStatus:refused?'refused':finish==='STOP'?'complete':'incomplete',
        usage:reported,...(modelVersion?{providerMetadata:{modelVersion}}:{})};
    }catch(error){
      const safe=sanitizeProviderError(error,[config.apiKey]);
      throw new ProviderError('code' in safe?String(safe.code):'PROVIDER_TRANSPORT_ERROR',safe.message,{
        ...(finish?{finishReason:finish}:{}),...(reported?{usage:reported}:{}),
        ...(modelVersion?{providerMetadata:{modelVersion}}:{})});
    }
  }};
}
