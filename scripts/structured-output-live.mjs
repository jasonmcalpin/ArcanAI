#!/usr/bin/env node
/** Explicit loopback-only contract verification. Caller owns runtime start/stop. No model-quality score. */
import{createArcanAI}from'../dist/src/index.js';
import{openAICompatiblePlugin,inspectOpenAICompatibleRuntime}from'../plugins/openai-compatible/dist/index.js';
import{randomUUID}from'node:crypto';
import{writeFileSync}from'node:fs';
import{execFileSync}from'node:child_process';
const [url,model,file]=process.argv.slice(2);
if(!url||!model||!file||!/^http:\/\/127\.0\.0\.1:\d+\/v1\/$/.test(url))throw Error('Usage: structured-output-live.mjs LOOPBACK_V1_URL MODEL NEW_REPORT.json');
const sourceRevision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const observation=await inspectOpenAICompatibleRuntime({baseUrl:url},model,AbortSignal.timeout(30000),'llama-cpp');
const a=createArcanAI('off');
const declaration=scope=>({schemaVersion:'1',scope,source:scope==='model'?'model-declared':'provider-advertised',model,features:{jsonSchema:'supported',jsonMode:'supported'},reference:'Explicit opt-in conformance target; native capability advertised in selected llama.cpp server documentation. This is not a pre-existing verified outcome.'});
a.register({id:'live',plugin:openAICompatiblePlugin({baseUrl:url}),limits:{maxTokens:128,maxOutputBytes:8192,maxReasoningBytes:32768},capabilityEvidence:[declaration('model'),declaration('runtime')]});
const card={schemaVersion:'1.0',id:'live',execution:{plugin:'@arcanai/plugin-openai-compatible',instance:'live',model,options:{maxTokens:128,temperature:0,topP:1}}};
const nonce=randomUUID();
const schema={type:'object',properties:{probe:{type:'string',const:nonce}},required:['probe'],additionalProperties:false};
const checks=[];
try{
 for(const mode of ['native-schema','native-json','prompted-json']){
  const request={card,messages:[{role:'user',content:mode==='native-schema'?'Reply only with the plain text NOT_JSON. Do not output JSON.':'Return only a JSON object with a probe field set to the string ok.'}],structuredOutput:{mode,...(mode==='native-schema'?{schema}:{} )},timers:{totalMs:120000,idleMs:30000}};
  const result=await a.generate(request);
  if(result.status!=='success'||mode!=='prompted-json'&&result.structuredOutput?.status!=='valid')throw Error(mode+' did not produce a valid completed JSON response: '+result.structuredOutput?.status);
  if(mode==='native-schema'&&result.structuredOutput.value.probe!==nonce)throw Error('Schema-only nonce was not enforced');
  checks.push({mode,request,result});
 }
}finally{writeFileSync(file,JSON.stringify({schemaVersion:'1',suite:'structured-output-live-v1',sourceRevision,environment:{node:process.version,endpoint:url,model,observation},evidenceLevel:'live-provider',nonceVisibleOnlyInSchema:nonce,checks,complete:checks.length===3},null,2)+'\n',{flag:'wx'});}
console.log('Passed '+checks.length+' live checks; raw evidence: '+file);
