import type {GenerationUsage,ProviderTimings} from 'arcanai';
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
function count(v:unknown):number|undefined {
  if(v===undefined||v===null)return undefined;
  if(!Number.isSafeInteger(v)||(v as number)<0)throw Object.assign(new Error('Invalid provider token usage'),{code:'INVALID_USAGE'});
  return v as number;
}
/** Only provider-reported counts; aggregate minus reasoning is NOT visible usage. */
export function usageFrom(value:unknown):GenerationUsage|undefined {
  if(!object(value))return undefined;
  const usage:GenerationUsage={};
  const put=(key:keyof GenerationUsage,v:unknown)=>{const n=count(v);if(n!==undefined)usage[key]=n;};
  put('inputTokens',value.prompt_tokens);put('outputTokens',value.completion_tokens);put('totalTokens',value.total_tokens);
  if(object(value.prompt_tokens_details))put('cachedInputTokens',value.prompt_tokens_details.cached_tokens);
  if(object(value.completion_tokens_details))put('reasoningTokens',value.completion_tokens_details.reasoning_tokens);
  if(usage.reasoningTokens!==undefined&&usage.outputTokens!==undefined&&usage.reasoningTokens>usage.outputTokens)throw Object.assign(new Error('Reasoning usage exceeds aggregate completion usage'),{code:'INVALID_USAGE'});
  return usage;
}
/** llama.cpp's explicitly reported decoder/prompt timings, not HTTP wall time. */
export function timingsFrom(value:unknown):ProviderTimings|undefined {
  if(!object(value))return undefined;
  const result:ProviderTimings={};
  for(const [native,key] of [['prompt_ms','inputProcessingMs'],['predicted_ms','outputGenerationMs'],['predicted_per_second','outputTokensPerSecond']] as const) {
    const n=value[native];if(n===undefined||n===null)continue;
    if(typeof n!=='number'||!Number.isFinite(n)||n<0)throw Object.assign(new Error('Invalid provider timing'),{code:'INVALID_TIMINGS'});
    result[key]=n;
  }
  return Object.keys(result).length?result:undefined;
}
export function validId(value:unknown):value is string {
  return typeof value==='string'&&value.length>0&&value.length<=256&&value===value.trim()&&!/[\x00-\x1f\x7f]/.test(value);
}
