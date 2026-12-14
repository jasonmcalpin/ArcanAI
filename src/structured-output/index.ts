import { Ajv2020 } from 'ajv/dist/2020.js';
import type { ValidateFunction } from 'ajv';
import requestSchema from './request.schema.json' with {type:'json'};
import policy from './policy.json' with {type:'json'};
import type {GenerateResult, JsonRecord, JsonValue, PluginExecutionRequest, StructuredOutputRequest, StructuredOutputResult} from '../types.js';
let ajv:Ajv2020|undefined,validRequest:ValidateFunction|undefined;
function engine(){return ajv??=new Ajv2020({strict:true,allErrors:true,allowUnionTypes:true,validateFormats:false});}
const compile=(schema:JsonRecord)=>{const validate=engine().compile(schema);engine().removeSchema(schema);return validate;};
const issue=(message:string):never=>{throw Object.assign(new TypeError(message),{code:'INVALID_STRUCTURED_OUTPUT'});};
function bounded(value:unknown,maxDepth:number,maxValues:number):boolean {
 const pending:Array<[unknown,number]>=[[value,0]];let count=0;
 while(pending.length){const [v,d]=pending.pop()!;if(d>maxDepth||++count>maxValues)return false;
  if(v&&typeof v==='object')for(const [k,x]of Object.entries(v)){
   if(['__proto__','constructor','prototype'].includes(k))return false;pending.push([x,d+1]);
  }else if(v!==null&&!['string','number','boolean'].includes(typeof v)||typeof v==='number'&&!Number.isFinite(v))return false;
 }return true;
}
/** Portable finite subset of JSON Schema 2020-12. No remote refs, regex, mutation, defaults or coercion. */
export function validateStructuredOutput(value:unknown):StructuredOutputRequest {
 if(!bounded(value,policy.maxSchemaDepth,policy.maxSchemaValues))issue('Structured output definition exceeds JSON/depth/value limits');
 if(new TextEncoder().encode(JSON.stringify(value)).length>policy.maxSchemaBytes)issue('Structured output schema exceeds byte limit');
 try{validRequest??=engine().compile(requestSchema);}catch{throw Object.assign(new Error('Structured-output validator unavailable in this execution environment'),{code:'STRUCTURED_VALIDATOR_UNAVAILABLE'});}
 if(!validRequest!(value))issue('Invalid structured output request: '+engine().errorsText(validRequest!.errors,{dataVar:'structuredOutput'}));
 const spec=structuredClone(value)as StructuredOutputRequest;
 if(spec.name!==undefined&&spec.mode!=='native-schema')issue('name applies only to native-schema');
 if(spec.schema){
  try {compile(spec.schema);}catch{issue('Invalid portable JSON Schema');}
  if(spec.mode!=='prompted-json'){
   if(spec.schema.type!=='object')issue('Portable native output requires an object root');
   const walk=(s:JsonRecord)=>{
    if(s.type==='object'||Array.isArray(s.type)&&s.type.includes('object')){
     const keys=Object.keys((s.properties??{})as JsonRecord),required=s.required as string[]|undefined;
     if(s.additionalProperties!==false||!required||required.length!==keys.length||keys.some(k=>!required.includes(k)))
      issue('Portable native object schemas require all properties required and additionalProperties:false');
    }
    for(const p of Object.values((s.properties??{})as JsonRecord))walk(p as JsonRecord);
    if(s.items)walk(s.items as JsonRecord);
    for(const p of (s.anyOf??[])as JsonRecord[])walk(p);
   };walk(spec.schema);
  }
 }
 return spec;
}
export interface StructuredOutputValidator {spec:StructuredOutputRequest;validate?:ValidateFunction}
export function prepareStructuredOutput(value:unknown):StructuredOutputValidator {
 const spec=validateStructuredOutput(value);return {spec,...(spec.schema?{validate:compile(spec.schema)}:{})};
}
/** Detect ambiguous configuration; never silently override a native provider format. */
export function rejectStructuredOutputConflict(request:PluginExecutionRequest,fields:readonly string[]):StructuredOutputRequest|undefined {
 if(request.structuredOutput&&fields.some(k=>Object.hasOwn(request.providerOptions,k)))
  throw Object.assign(new TypeError('structuredOutput conflicts with a provider-native format option'),{code:'OPTION_CONFLICT'});
 return request.structuredOutput?validateStructuredOutput(request.structuredOutput):undefined;
}
/** Shape validity is separate from provider enforcement, semantic truth and tool authorization. */
export function structuredOutputResult(prepared:StructuredOutputValidator,result:GenerateResult):StructuredOutputResult {
 const base={revision:policy.revision,mode:prepared.spec.mode,...(prepared.spec.schema?{schema:structuredClone(prepared.spec.schema)}:{}),...(prepared.spec.name?{name:prepared.spec.name}:{}),enforcement:prepared.spec.mode==='prompted-json'?'prompted' as const:'provider-requested' as const};
 if(result.status!=='success')return {...base,status:'not-evaluated'};
 if(result.outputStatus==='incomplete')return {...base,status:'incomplete'};
 if(result.refusal||result.outputStatus==='refused')return {...base,status:'refused'};
 if(result.toolCalls?.length)return {...base,status:'tool-call'};
 if(result.outputStatus!=='complete')return {...base,status:'completion-unverified'};
 let value:JsonValue;
 try {value=JSON.parse(result.text??'')as JsonValue;}catch{return {...base,status:'invalid-json'};}
 if(!bounded(value,policy.maxOutputDepth,policy.maxOutputValues))return {...base,status:'invalid-json'};
 if(prepared.spec.mode==='native-json'&&(!value||typeof value!=='object'||Array.isArray(value)))return {...base,status:'schema-mismatch',errors:[{path:'',keyword:'type',message:'native-json requires an object'}]};
 if(prepared.validate&&!prepared.validate(value))return {...base,status:'schema-mismatch',errors:(prepared.validate.errors??[]).slice(0,policy.maxErrors).map(e=>({path:e.instancePath,keyword:e.keyword,message:e.message??'invalid'}))};
 return {...base,status:'valid',value};
}
