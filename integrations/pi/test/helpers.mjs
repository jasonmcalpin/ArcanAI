import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { digest } from '../src/selection.mjs';
export async function fixture(endpoint = 'http://127.0.0.1:1/v1/') {
  const catalog = JSON.parse(await readFile(new URL('../examples/catalog.json', import.meta.url)));
  const card = {schemaVersion:'1.0',id:'fixture',execution:{plugin:'@arcanai/plugin-openai-compatible',instance:'fixture',model:'fixture',options:{maxTokens:128}}};
  const candidate = { id:'fixture', authorized:true, profileId:catalog.profiles[0].id, profileDigest:digest(catalog.profiles[0]),
    modelId:'fixture/model',modelRevision:'fixture-revision',card,cardDigest:digest(card) };
  const policy = { id:'balanced',maxEvidenceAgeMs:365*86400000,evidenceStatuses:['provenance-limited'],requiredCapabilities:['text','streaming','cancellation'],minimumLimits:{allocatedContext:4096,maxOutputTokens:128},
    measurements:[{id:'latency',dimension:'performance',pointer:'/evidence/0/measurements/0/metrics/firstVisibleMs',unit:'ms',unavailable:'reject',maximum:50}],preferences:[{measurement:'latency',direction:'minimize'}] };
  const config = {schemaVersion:1,catalogPath:'catalog.json',catalogDigest:digest(catalog),providerId:'arcanai-fixture',availabilityTimeoutMs:1000,
    instances:[{id:'fixture',plugin:'openai-compatible',endpoint,capabilityEvidence:[{schemaVersion:'1',scope:'runtime',source:'runtime-observed',model:'fixture',features:{toolCalls:'supported',toolContinuation:'supported'},limits:{allocatedContext:4096,maxOutputTokens:128}},{schemaVersion:'1',scope:'model',source:'model-declared',model:'fixture',features:{toolCalls:'supported',toolContinuation:'supported'}}]}],candidates:[candidate],policies:[policy]};
  return {config,catalog};
}
export async function server() {
  const state = {mode:'text', requests:[], sockets:new Set()};
  const http = createServer(async(req,res)=>{
    req.on('error',()=>{});res.on('error',()=>{});
    if(req.url==='/v1/models') {res.setHeader('content-type','application/json');res.end(JSON.stringify({data:state.mode==='missing'?[]:[{id:'fixture'}]}));return;}
    if(req.url!=='/v1/chat/completions'){res.writeHead(404);res.end();return;}
    let body='';for await(const part of req)body+=part;
    const payload=JSON.parse(body);state.requests.push(payload);
    if(state.mode==='unauthorized'){res.writeHead(401);res.end('{"error":{"message":"bad key"}}');return;}
    res.writeHead(200,{'content-type':'text/event-stream'});
    const send=v=>res.write('data: '+JSON.stringify(v)+'\n\n');
    if(state.mode==='stall'){send({choices:[{delta:{content:'partial'},finish_reason:null}]});return;}
    if(state.mode==='malformed'){res.end('data: {broken\n\n');return;}
    const tool=state.mode==='tool'&&!payload.messages.some(m=>m.role==='tool');
    if(tool)send({choices:[{delta:{tool_calls:[{index:0,id:'call1',type:'function',function:{name:'fixture_echo',arguments:'{"text":"hello"}'}}]},finish_reason:null}]});
    else send({choices:[{delta:{content:state.mode==='empty'?'':'héllo ✓'},finish_reason:null}]});
    send({choices:[{delta:{},finish_reason:tool?'tool_calls':state.mode==='length'?'length':'stop'}]});
    if(state.mode!=='no-usage')send({choices:[],usage:{prompt_tokens:10,completion_tokens:2,total_tokens:12,prompt_tokens_details:{cached_tokens:0}}});
    res.end('data: [DONE]\n\n');
  });
  http.on('connection',socket=>{state.sockets.add(socket);socket.on('close',()=>state.sockets.delete(socket));});
  await new Promise(r=>http.listen(0,'127.0.0.1',r));
  return {state,endpoint:`http://127.0.0.1:${http.address().port}/v1/`,async close(){http.closeAllConnections();await new Promise(r=>http.close(r));}};
}
