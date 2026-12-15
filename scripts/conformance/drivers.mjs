// Trusted protocol fixture bindings. Shared assertions and report semantics live in the public suite.
import assert from 'node:assert/strict';
import { openAICompatiblePlugin } from '../../plugins/openai-compatible/dist/index.js';
import { openAIResponsesPlugin } from '../../plugins/openai/dist/index.js';
import { anthropicMessagesPlugin } from '../../plugins/anthropic/dist/index.js';
import { geminiGenerateContentPlugin } from '../../plugins/gemini/dist/index.js';
import { ollamaPlugin } from '../../plugins/ollama/dist/index.js';
import { transformersJsPlugin } from '../../plugins/transformersjs/dist/index.js';

const encode = new TextEncoder();
const sse=packets=>packets.map(x=>'data: '+(typeof x==='string'?x:JSON.stringify(x))+'\n\n');
function exchanges(protocol,scenario,recover) {
 const id=recover?'text':scenario.id;
 const calls=['single-call','fragmented-call','visible-call','batch','duplicate-call','invalid-arguments','malformed-id','call-limit'].includes(id)
  ? Array.from({length:['batch','duplicate-call','call-limit'].includes(id)?2:1},(_,i)=>({id:id==='duplicate-call'?'duplicate':id==='malformed-id'?'bad\nid':`call-${i}`,name:'inspect',args:id==='invalid-arguments'?'invalid-json':JSON.stringify({key:String.fromCharCode(65+i)})})):[];
 let text=id==='disconnect'||id==='stream-cancel'?'partial':scenario.text??'';
 if(recover)text='hello world';
 if(id==='text-limit')text='exceeds the bound';
 const reasoning=id.startsWith('reasoning')?'reported reasoning':undefined;
 const usage={input_tokens:9,output_tokens:7};
 const incomplete=scenario.outputStatus==='incomplete';
 if(protocol==='gemini')return sse([
 ...(reasoning?[{candidates:[{index:0,content:{parts:[{text:reasoning,thought:true}]}}]}]:[]),
 ...(text?[{candidates:[{index:0,content:{parts:[{text}]}}]}]:[]),
 ...(id==='disconnect'||id==='stream-cancel'?[]:[{candidates:[{index:0,finishReason:scenario.refusal?'SAFETY':incomplete?'MAX_TOKENS':'STOP'}],usageMetadata:{promptTokenCount:9,candidatesTokenCount:5,thoughtsTokenCount:2,totalTokenCount:16}}])]);
 if(protocol==='compatible')return sse([
 ...(reasoning?[{choices:[{delta:{reasoning_content:reasoning}}]}]:[]),
 ...(scenario.refusal?[{choices:[{delta:{refusal:scenario.refusal}}]}]:[]),
 ...(text?[{choices:[{delta:{content:text}}]}]:[]),
 ...calls.flatMap((c,index)=>[{choices:[{delta:{tool_calls:[{index,id:c.id,function:{name:c.name,arguments:c.args.slice(0,5)}}]}}]},
 {choices:[{delta:{tool_calls:[{index,function:{arguments:c.args.slice(5)}}]}}]}]),
 ...(id==='disconnect'||id==='stream-cancel'?[]:[{choices:[{delta:{},finish_reason:incomplete?'length':calls.length?'tool_calls':'stop'}],usage:{prompt_tokens:9,completion_tokens:7}},'[DONE]'])]);
 if(protocol==='responses')return sse([
 ...(reasoning?[{type:'response.reasoning_summary_text.delta',delta:reasoning}]:[]),
 ...(scenario.refusal?[{type:'response.refusal.delta',delta:scenario.refusal}]:[]),
 ...(text?[{type:'response.output_text.delta',delta:text}]:[]),
 ...calls.flatMap((c,i)=>[{type:'response.output_item.added',item:{type:'function_call',id:'item-'+i,call_id:c.id,name:c.name}},
 {type:'response.function_call_arguments.delta',item_id:'item-'+i,delta:c.args.slice(0,5)},
 {type:'response.function_call_arguments.delta',item_id:'item-'+i,delta:c.args.slice(5)}]),
 ...(id==='disconnect'||id==='stream-cancel'?[]:[{type:incomplete?'response.incomplete':'response.completed',response:{status:incomplete?'incomplete':'completed',...(incomplete?{incomplete_details:{reason:'max_output_tokens'}}:{}),usage}}])]);
 if(protocol==='anthropic')return sse([
 {type:'message_start',message:{usage:{input_tokens:9}}},
 ...(reasoning?[{type:'content_block_delta',index:0,delta:{type:'thinking_delta',thinking:reasoning}}]:[]),
 ...(text?[{type:'content_block_delta',index:0,delta:{type:'text_delta',text}}]:[]),
 ...calls.flatMap((c,i)=>[{type:'content_block_start',index:i+1,content_block:{type:'tool_use',id:c.id,name:c.name,input:{}}},
 {type:'content_block_delta',index:i+1,delta:{type:'input_json_delta',partial_json:c.args.slice(0,5)}},
 {type:'content_block_delta',index:i+1,delta:{type:'input_json_delta',partial_json:c.args.slice(5)}}]),
 ...(id==='disconnect'||id==='stream-cancel'?[]:[{type:'message_delta',delta:{stop_reason:scenario.refusal?'refusal':incomplete?'max_tokens':calls.length?'tool_use':'end_turn'},usage:{output_tokens:7}},{type:'message_stop'}])]);
 return [
 ...(text||reasoning||calls.length?[{message:{content:text,...(reasoning?{thinking:reasoning}:{}),...(calls.length?{tool_calls:calls.map(c=>({id:c.id,function:{name:c.name,arguments:id==='invalid-arguments'?'invalid':JSON.parse(c.args)}}))}:{})},done:false}]:[]),
 ...(id==='disconnect'||id==='stream-cancel'?[]:[{done:true,done_reason:incomplete?'length':'stop',prompt_eval_count:9,eval_count:7}])
 ].map(x=>JSON.stringify(x)+'\n');
}
const factories={gemini:geminiGenerateContentPlugin,compatible:openAICompatiblePlugin,responses:openAIResponsesPlugin,anthropic:anthropicMessagesPlugin,ollama:ollamaPlugin};
const configs={gemini:{apiKey:'fixture-secret'},compatible:{baseUrl:'http://127.0.0.1:9/v1/'},responses:{apiKey:'fixture-secret'},anthropic:{apiKey:'fixture-secret'},ollama:{endpoint:'http://127.0.0.1:9/'}};
const plugins={gemini:'@arcanai/plugin-gemini',compatible:'@arcanai/plugin-openai-compatible',responses:'@arcanai/plugin-openai',anthropic:'@arcanai/plugin-anthropic',ollama:'@arcanai/plugin-ollama',transformers:'@arcanai/plugin-transformersjs'};
export function fixtureHarness(protocol) {
 return {plugin:plugins[protocol],model:'fixture-model',environment:{node:process.version,protocol,providerVersion:'controlled-protocol-fixtures',pluginVersion:'0.0.0'},evidenceLevel:'deterministic-contract',
 async bind(scenario) {
  let dispatches=0,cancelled=0;
  const streams=[];
  const options={};
  if(protocol==='transformers') {
   let active=false,unblock;
   const plugin=transformersJsPlugin({runtime:{async generate(messages,{streamer}){
    active=true;dispatches++;
    try {if(scenario.id==='unknown-option')throw Error('unexpected dispatch');
    if(scenario.id==='idle-timeout'||scenario.id==='total-timeout') {
      if(dispatches===1)await new Promise(resolve=>{unblock=resolve;});
    }
    const text=scenario.id==='text-limit'&&dispatches===1?'too long':scenario.text??'hello world';
    streamer.onText(text);for(let n=0;n<7;n++)streamer.onToken();
    } finally {active=false;}
   }},createStreamer:c=>c,stoppingCriteria:{reset(){},interrupt(){cancelled++;unblock?.();}}});
   return {instance:{id:'fixture',plugin},providerOptions:options,
     ...(['empty','malformed','disconnect','transport'].includes(scenario.id)||scenario.id.startsWith('http-')?{notApplicable:'Embedded runtime port has no HTTP response framing or status codes'}:{}),
     settle:()=>new Promise(resolve=>setImmediate(resolve)),async verify(){
     // Timeout is bounded best effort; wait for the deliberately delayed runtime to drain.
     if(active)await new Promise(resolve=>setTimeout(resolve,50));assert.equal(active,false);
     if(scenario.dispatch===false)assert.equal(dispatches,0);
   }};
  }
  const transport=async(_url,init)=>{
   dispatches++;
   const body=JSON.parse(init.body);if(protocol==='gemini'){assert.match(String(_url),/models\/fixture-model:streamGenerateContent/);assert.ok(body.contents);}else{assert.equal(body.model,'fixture-model');assert.equal(body.stream,true);}
   const serialized=JSON.stringify(body);
   if(scenario.id==='continuation') {
    assert.match(serialized,/earlier-a/);assert.match(serialized,/earlier-b/);assert.match(serialized,/successful receipt/);assert.match(serialized,/denied receipt/);
   }
   if(scenario.structuredOutput){
    const spec=scenario.structuredOutput;
    const expected=spec.mode==='native-json'?{type:'json_object'}:{type:'json_schema',json_schema:{name:'result',strict:true,schema:spec.schema}};
    if(protocol==='gemini'){assert.equal(body.generationConfig.responseMimeType,'application/json');assert.deepEqual(body.generationConfig.responseJsonSchema,spec.mode==='native-schema'?spec.schema:undefined);}
    else if(protocol==='ollama')assert.deepEqual(body.format,spec.mode==='native-json'?'json':spec.schema);
    else if(protocol==='responses')assert.deepEqual(body.text.format,spec.mode==='native-json'?{type:'json_object'}:{type:'json_schema',name:'result',strict:true,schema:spec.schema});
    else if(protocol==='anthropic')assert.deepEqual(body.output_config,{format:{type:'json_schema',schema:spec.schema}});
    else assert.deepEqual(body.response_format,expected);
   }
   if(scenario.id.startsWith('http-'))return new Response(null,{status:Number(scenario.id.slice(5))});
   if(scenario.id==='transport')throw Error('controlled transport failure');
   if(scenario.id==='empty')return new Response('');
   if(scenario.id==='malformed')return new Response(protocol==='ollama'?'not-json\n':'data: not-json\n\n');
   let pending=scenario.recover&&dispatches>1?exchanges(protocol,scenario,true):exchanges(protocol,scenario,false);
   const hung=dispatches===1&&['stream-cancel','idle-timeout','total-timeout'].includes(scenario.id);
   if(hung&&scenario.id!=='stream-cancel')pending=[];
   const stream=new ReadableStream({
    start(c){for(const chunk of pending)c.enqueue(encode.encode(chunk));if(!hung)c.close();
      if(hung)init.signal.addEventListener('abort',()=>{try{c.error(new Error('aborted'));}catch{}},{once:true});
    },cancel(){cancelled++;}
   });streams.push(stream);return new Response(stream);
  };
  return {...(protocol==='gemini'&&scenario.refusal?{notApplicable:'GenerateContent reports refusal classifications, not a provider refusal message'}:{}),...(protocol==='ollama'&&scenario.refusal?{notApplicable:'Ollama has no explicit refusal field in the tested protocol'}:{}),instance:{id:'fixture',capabilityEvidence:scenario.structuredOutput?['model','runtime'].map(scope=>({schemaVersion:'1',scope,source:scope==='model'?'model-declared':'runtime-observed',model:'fixture-model',features:{jsonMode:'supported',jsonSchema:'supported'}})):[],plugin:factories[protocol]({...configs[protocol],fetch:transport})},providerOptions:options,settle:()=>new Promise(resolve=>setImmediate(resolve)),verify(){
   if(scenario.dispatch===false)assert.equal(dispatches,0,'Unexpected provider dispatch');
   if(scenario.id==='stream-cancel')assert.ok(streams.every(s=>!s.locked),'Streaming reader lock was not released');
  }};
 }
 };
}
export const fixtureProtocols=Object.freeze(Object.keys(plugins));
