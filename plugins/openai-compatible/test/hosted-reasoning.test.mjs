import test from 'node:test';
import assert from 'node:assert/strict';
import {createArcanAI} from '../../../dist/src/index.js';
import {openAICompatiblePlugin} from '../dist/index.js';
async function run(delta){
 const plugin=openAICompatiblePlugin({baseUrl:'https://example.com/v1/',fetch:async()=>new Response('data: '+JSON.stringify({choices:[{delta}]})+'\n\ndata: '+JSON.stringify({choices:[{delta:{content:'answer'},finish_reason:'stop'}]})+'\n\ndata: [DONE]\n\n')});
 const e=createArcanAI('off');e.register({id:'fixture',plugin});return e.generate({card:{schemaVersion:'1.0',id:'fixture',execution:{plugin:plugin.id,instance:'fixture',model:'fixture'}},messages:[{role:'user',content:'input'}]});
}
test('compatible hosted reasoning field is separate and dual aliases are not duplicated',async()=>{
 for(const delta of [{reasoning:'summary'},{reasoning:'summary',reasoning_content:'summary'}]){const r=await run(delta);assert.equal(r.status,'success');assert.equal(r.text,'answer');assert.equal(r.reasoning,'summary');}
});
test('opaque reasoning continuation and conflicting aliases fail explicitly',async()=>{
 for(const delta of [{reasoning_details:[{type:'reasoning.encrypted',data:'signed'}]},{reasoning:'a',reasoning_content:'b'},{reasoning:{text:'invalid'}}]){const r=await run(delta);assert.equal(r.status,'error');assert.ok(!JSON.stringify(r).includes('signed'));}
});
