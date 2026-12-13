import type { CapabilityName, CapabilityEvidence, CapabilitySupport, CapabilityDiscovery,
  ExecutionCard, GenerateRequest, PluginDescriptor, PluginInstance, GenerationOptions, PluginCapabilities } from './types.js';

export const CAPABILITY_NAMES: readonly CapabilityName[] = Object.freeze([
  'text','image','textOutput','imageOutput','streaming','reasoning','toolCalls',
  'toolCallBatches','toolContinuation','structuredOutput','jsonMode','jsonSchema',
  'embeddings','tokenCounting','runtimeInspection','cancellation','reasoningControl',
  'usage','timing','readiness','loading','unloading'
]);
const conditional = new Set<CapabilityName>(['image','reasoning','toolCalls','toolCallBatches',
  'toolContinuation','structuredOutput','jsonMode','jsonSchema','reasoningControl']);
const runtimeConditional = new Set<CapabilityName>(['tokenCounting','runtimeInspection','readiness','loading','unloading']);
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const keys = (v: Record<string,unknown>, allowed: string[]) => {
  for (const key of Object.keys(v)) if (!allowed.includes(key)) throw new TypeError(`Unknown capability field: ${key}`);
};
function features(value: unknown): void {
  if (!object(value)) throw new TypeError('capability features must be an object');
  for (const [key,state] of Object.entries(value)) {
    if (!CAPABILITY_NAMES.includes(key as CapabilityName) || !['supported','unsupported','unknown'].includes(String(state)))
      throw new TypeError(`Invalid capability feature: ${key}`);
  }
}
function sampling(value: unknown): void {
  if (value !== undefined && (!Array.isArray(value) || new Set(value).size!==value.length ||
    value.some(x=>!['temperature','topP','maxTokens'].includes(x)))) throw new TypeError('Invalid samplingControls');
}
export function validateLegacyCapabilities(value: unknown): PluginCapabilities {
  if(!object(value)||value.schemaVersion!=='1'||!Array.isArray(value.modalities)||
    value.modalities.some(x=>x!=='text'&&x!=='image')||typeof value.streaming!=='boolean'||typeof value.toolCalls!=='boolean')
    throw new TypeError('Legacy capabilities require schemaVersion 1, text/image modalities and boolean streaming/toolCalls');
  return structuredClone(value) as unknown as PluginCapabilities;
}
export function validatePluginDescriptor(value: unknown): PluginDescriptor {
  if (!object(value) || value.schemaVersion!=='1') throw new TypeError('Invalid plugin descriptor schemaVersion');
  keys(value,['schemaVersion','features','samplingControls']); features(value.features); sampling(value.samplingControls);
  return structuredClone(value) as unknown as PluginDescriptor;
}
export function validateCapabilityEvidence(value: unknown, model?: string, scope?: 'model'|'runtime'): CapabilityEvidence {
  if (!object(value) || value.schemaVersion!=='1') throw new TypeError('Invalid capability evidence schemaVersion');
  keys(value,['schemaVersion','scope','source','model','features','limits','samplingControls','reference']);
  if (!['model','runtime'].includes(String(value.scope)) || (scope && value.scope!==scope) ||
    !['model-declared','provider-advertised','runtime-observed','conformance-verified'].includes(String(value.source)) ||
    typeof value.model!=='string' || !value.model.trim() || (model!==undefined && value.model!==model))
    throw new TypeError('Capability evidence must identify its model, scope and source');
  if (value.scope==='model' && value.source==='runtime-observed') throw new TypeError('Runtime observations require runtime scope');
  if (value.features!==undefined) features(value.features);
  if (value.limits!==undefined) {
    if (!object(value.limits)) throw new TypeError('Capability limits must be an object');
    keys(value.limits,['advertisedContext','allocatedContext','maxOutputTokens','concurrency']);
    for (const v of Object.values(value.limits)) if (!Number.isSafeInteger(v) || (v as number)<=0)
      throw new TypeError('Capability limits must be positive safe integers');
    if (value.scope==='model' && value.limits.allocatedContext!==undefined)
      throw new TypeError('Allocated context belongs to runtime evidence');
  }
  sampling(value.samplingControls);
  if (value.reference!==undefined && (typeof value.reference!=='string' || !value.reference.trim() || value.reference.length>2048))
    throw new TypeError('Capability evidence reference must be a bounded string');
  if (value.source==='conformance-verified' && !value.reference) throw new TypeError('Verified evidence requires a report reference');
  return structuredClone(value) as unknown as CapabilityEvidence;
}
export function discoverCapabilities(instance: PluginInstance, card: ExecutionCard): CapabilityDiscovery {
  const descriptor = instance.plugin.descriptor ? validatePluginDescriptor(instance.plugin.descriptor) : undefined;
  const legacy = instance.capabilities===undefined?undefined:validateLegacyCapabilities(instance.capabilities);
  const host: PluginDescriptor | undefined = legacy ? {schemaVersion:'1',features:{
    text:legacy.modalities.includes('text')?'supported':'unsupported',
    image:legacy.modalities.includes('image')?'supported':'unsupported',
    streaming:legacy.streaming?'supported':'unsupported',toolCalls:legacy.toolCalls?'supported':'unsupported'
  }} : undefined;
  const observations = [card.execution.capabilities,
    ...(instance.capabilityEvidence??[]).filter(x=>x.model===card.execution.model)]
    .filter((x): x is CapabilityEvidence=>x!==undefined).map(x=>validateCapabilityEvidence(x,card.execution.model));
  const result = {} as CapabilityDiscovery['features'];
  for (const name of CAPABILITY_NAMES) {
    const integrationClaims=[descriptor?.features[name],host?.features[name]].filter(x=>x!==undefined);
    const integration: CapabilitySupport = integrationClaims.includes('unsupported')?'unsupported':
      integrationClaims.includes('supported')?'supported':'unknown';
    const claims=observations.map(x=>x.features?.[name]).filter(x=>x!==undefined);
    const complete = !conditional.has(name) || (['model','runtime'] as const).every(scope=>
      observations.some(x=>x.scope===scope && x.features?.[name]==='supported'));
    const runtimeComplete=!runtimeConditional.has(name)||observations.some(x=>x.scope==='runtime'&&x.features?.[name]==='supported');
    const effective: CapabilitySupport = integration==='unsupported'||claims.includes('unsupported')?'unsupported':
      integration==='supported'&&!claims.includes('unknown')&&complete&&runtimeComplete?'supported':'unknown';
    result[name]={integration,effective};
  }
  const limits: CapabilityDiscovery['limits']={};
  for (const item of observations) for (const [key,value] of Object.entries(item.limits??{})) {
    const k=key as keyof typeof limits;
    limits[k]=Math.min(limits[k]??Infinity,value!);
  }
  if(instance.limits?.maxTokens!==undefined) limits.maxOutputTokens=Math.min(limits.maxOutputTokens??Infinity,instance.limits.maxTokens);
  return {schemaVersion:'1',instance:instance.id,plugin:instance.plugin.id,model:card.execution.model,
    features:result,limits,evidence:[...(descriptor?[{source:'plugin-declared' as const,descriptor}]:[]),
      ...(host?[{source:'host-declared' as const,descriptor:host}]:[]),...observations]};
}
/** No provider I/O, implicit probing, fallback, truncation or feature substitution. */
export function capabilityFailure(instance: PluginInstance, request: GenerateRequest,
  options?: GenerationOptions): string | null {
  const view=discoverCapabilities(instance,request.card);
  const required=request.requiredCapabilities??[];
  if (!Array.isArray(required) || required.some(x=>!CAPABILITY_NAMES.includes(x))) throw new TypeError('Unknown required model capability');
  for(const name of required) {
    // Preserve the original four adapter-level requirements. Model/runtime denials still veto them.
    const legacy=['text','image','streaming','toolCalls'].includes(name);
    const state=legacy&&view.features[name].effective==='unknown'?view.features[name].integration:view.features[name].effective;
    if(state!=='supported')return `${name}: ${state} required capability`;
  }
  const inferred: CapabilityName[]=[];
  if(request.messages.some(m=>Array.isArray(m.content)&&m.content.some(p=>p.type==='image'))) inferred.push('image');
  if(request.messages.some(m=>m.role==='tool'||m.toolCalls?.length)) inferred.push('toolContinuation');
  if(inferred.some(name=>view.evidence.some(e=>'scope' in e && e.features?.[name]==='unsupported'))) return 'Requested content or history is unsupported';
  if(options) {
    const controls=[instance.plugin.descriptor?.samplingControls,
      ...view.evidence.filter((x):x is CapabilityEvidence=>'scope' in x).map(x=>x.samplingControls)].filter(x=>x!==undefined);
    for(const key of Object.keys(options) as Array<keyof GenerationOptions>)
      if(controls.some(allowed=>!allowed!.includes(key))) return `Unsupported sampling control: ${key}`;
    if(options.maxTokens!==undefined && view.limits.maxOutputTokens!==undefined && options.maxTokens>view.limits.maxOutputTokens)
      return 'Requested output allocation exceeds declared model/runtime limit';
  }
  if(request.context) {
    const {preparedInputTokens:input,reservedOutputTokens:output}=request.context;
    if(!Number.isSafeInteger(input)||input<0||!Number.isSafeInteger(output)||output<=0||!Number.isSafeInteger(input+output))
      throw new TypeError('Context accounting requires exact nonnegative input and positive reserved output integers');
    if(options?.maxTokens!==output) return 'Reserved output must equal effective maxTokens';
    if(view.limits.allocatedContext===undefined) return 'Allocated runtime context is unknown';
    const ceiling=Math.min(view.limits.advertisedContext??Infinity,view.limits.allocatedContext);
    if(!Number.isFinite(ceiling)) return 'Runtime/model context capacity is unknown';
    if(input+output>ceiling) return 'Prepared input plus reserved output exceeds context capacity';
  }
  return null;
}
