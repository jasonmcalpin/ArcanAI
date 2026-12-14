/** Opt-in, three bounded loopback requests. No model/service loading, tool execution or quality scoring. */
import {writeFile,readFile,readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {createArcanAI} from '../dist/src/index.js';
import {openAICompatiblePlugin,inspectOpenAICompatibleRuntime,countLlamaCppInputTokens} from '../plugins/openai-compatible/dist/index.js';
import {sourceProvenance} from './source-provenance.mjs';
export async function verifyEcosystemLocal({endpoint,model,output}) {
 if(process.platform!=='linux')throw Error('Local host diagnostics require Linux /proc and hwmon');
 const url=new URL(endpoint);
 if(url.protocol!=='http:'||url.hostname!=='127.0.0.1'||url.pathname!=='/v1/'||url.search||url.hash||url.username||url.password)throw Error('Explicit loopback /v1/ endpoint required');
 if(!/^[A-Za-z0-9._-]+$/.test(model))throw Error('Explicit model identifier required');
 const config={baseUrl:endpoint,fetch:(url,init)=>fetch(url,{...init,redirect:'error'})};
 const report={schemaVersion:'1',suiteRevision:'ecosystem-local-smoke-v1',plugin:'@arcanai/plugin-openai-compatible',model,evidenceLevel:'live-provider',environment:{node:process.version,...await sourceProvenance()},generations:[]};
 async function snapshot(){
  const data={meminfo:await readFile('/proc/meminfo','utf8'),vmstat:await readFile('/proc/vmstat','utf8'),diskstats:await readFile('/proc/diskstats','utf8'),thermal:{},processes:[],experimentalUnits:spawnSync('systemctl',['--user','is-active','qwen4-mini','bml-mini-eval','bml-knowledge-curation','arcanai-structured-probe'],{encoding:'utf8'}).stdout.trim().split('\n')};
  for(const entry of await readdir('/proc'))if(/^\d+$/.test(entry))try{
   const cmd=await readFile('/proc/'+entry+'/cmdline','utf8');
   if(/(?:^|\/)llama-server\x00|(?:^|\/)ollama\x00serve/.test(cmd))data.processes.push({pid:Number(entry),argv:cmd.split('\x00').filter(Boolean),status:await readFile('/proc/'+entry+'/status','utf8')});
  }catch{}
  for(const hw of await readdir('/sys/class/hwmon'))for(const name of await readdir('/sys/class/hwmon/'+hw))if(/^temp\d+_input$/.test(name))try{data.thermal[hw+'/'+name]=Number(await readFile('/sys/class/hwmon/'+hw+'/'+name,'utf8'));}catch{}
  return data;
 }
 const save=()=>writeFile(output,JSON.stringify(report,null,2)+'\n');
 await writeFile(output,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 report.before=await snapshot();await save();
 const available=Number(/^MemAvailable:\s+(\d+)/m.exec(report.before.meminfo)?.[1]);
 if(!Number.isFinite(available)||available<2*1024*1024||Object.values(report.before.thermal).some(t=>t>=95000)){
  report.failure='Local smoke resource preflight failed';await save();throw Error(report.failure);
 }
 const engine=createArcanAI('off');engine.register({id:'live',plugin:openAICompatiblePlugin(config)});
 const card={schemaVersion:'1.0',id:'ecosystem-live',execution:{plugin:report.plugin,instance:'live',model,options:{maxTokens:64,temperature:0,topP:1}}};
 try {
  report.inspection=await inspectOpenAICompatibleRuntime(config,model,AbortSignal.timeout(10000),'llama-cpp');
  for(const id of ['text','cancellation','recovery']){
   const messages=[{role:'user',content:id==='cancellation'?'List integers from 1 to 100. /no_think':'Reply with READY. /no_think'}];
   const start=performance.now();const preparedInputTokens=await countLlamaCppInputTokens(config,{model,messages,options:card.execution.options,providerOptions:{}},AbortSignal.timeout(10000));
   const preflightMs=performance.now()-start;
   if(preparedInputTokens+64>report.inspection.attributes.context)throw Error('Prepared input and reservation exceed observed allocation');
   const controller=new AbortController(),eventTypes=[];let result;
   for await(const event of engine.stream({card,messages,signal:controller.signal,timers:{totalMs:60000,idleMs:20000,heartbeatMs:1000}})){
    eventTypes.push(event.type);
    if(id==='cancellation'&&['text-delta','reasoning-delta'].includes(event.type))controller.abort();
    if(event.type==='completed'||event.type==='failed')result=event.result;
   }
   report.generations.push({id,preparedInputTokens,reservedOutputTokens:64,preflightMs,eventTypes,result});await save();
   if(result?.status!==(id==='cancellation'?'cancelled':'success'))throw Error('Live integration terminal outcome differs');
  }
 }catch(error){report.failure=error instanceof Error?error.message:'Live verification failed';}
 finally{report.after=await snapshot();await save();}
 if(report.failure)throw Error(report.failure);
 return report;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const args=process.argv.slice(2);if(args.length!==6||args[0]!=='--endpoint'||args[2]!=='--model'||args[4]!=='--output')throw Error('Use --endpoint http://127.0.0.1:PORT/v1/ --model MODEL --output NEW.json');
 const report=await verifyEcosystemLocal({endpoint:args[1],model:args[3],output:args[5]});console.log(JSON.stringify(report.generations.map(g=>({id:g.id,status:g.result.status}))));
}
