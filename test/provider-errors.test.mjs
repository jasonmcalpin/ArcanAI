import test from 'node:test';
import assert from 'node:assert/strict';
import { createArcanAI } from '../dist/src/index.js';
import { openAIResponsesPlugin } from '../plugins/openai/dist/index.js';
import { anthropicMessagesPlugin } from '../plugins/anthropic/dist/index.js';
import { ollamaPlugin } from '../plugins/ollama/dist/index.js';
for(const [name,factory,config] of [['openai',openAIResponsesPlugin,{apiKey:'private-key'}],['anthropic',anthropicMessagesPlugin,{apiKey:'private-key'}],['ollama',ollamaPlugin,{endpoint:'http://localhost:11434',headers:{Authorization:'private-key'}}]]) {
 test(name+' sanitizes configured credentials in transport errors and recovers',async()=>{
 let fail=true;const plugin=factory({...config,fetch:async()=>{if(fail)throw Object.assign(Error('transport private-key failed'),{partial:{providerMetadata:{Authorization:'private-key'}}});return new Response(null,{status:429});}});
 const engine=createArcanAI();engine.register({id:'fixture',plugin});
 const card={schemaVersion:'1.0',id:'fixture',execution:{plugin:plugin.id,instance:'fixture',model:'fixture',options:{maxTokens:32}}};
 const r=await engine.generate({card,messages:[],diagnostics:'trace'});assert.equal(r.error.code,'PROVIDER_TRANSPORT_ERROR');assert.doesNotMatch(JSON.stringify(r),/private-key/);
 fail=false;const limited=await engine.generate({card,messages:[]});assert.equal(limited.error.category,'rate-limit');assert.equal(limited.error.retryable,true);assert.equal(limited.error.httpStatus,429);
 });
}
