/** Package-boundary regression: nested clean build and real Git dependency install.
 * Uses default package-manager cache/store settings; no model or provider requests.
 */
import assert from 'node:assert/strict';
import {cp,mkdir,mkdtemp,readFile,readdir,rm,symlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url));
const manager=process.argv[2];
if(!['npm','pnpm'].includes(manager))throw Error('Use node scripts/verify-consumer-install.mjs npm|pnpm');
function run(command,args,cwd,quiet=false){
 const result=spawnSync(command,args,{cwd,encoding:'utf8',timeout:1200000,maxBuffer:8*1024*1024});
 if(!quiet||result.status!==0){process.stdout.write(result.stdout??'');process.stderr.write(result.stderr??'');}
 if(result.error)throw result.error;
 assert.equal(result.status,0,`${command} ${args.join(' ')} failed`);
 return result.stdout.trim();
}
const scratch=await mkdtemp(path.join(tmpdir(),'arcanai-consumer-'));
try {
 const source=path.join(scratch,'node_modules','arcanai-source');
 await mkdir(source,{recursive:true});
 for(const name of ['src','test','plugins','scripts','package.json','package-lock.json','tsconfig.json'])
  await cp(path.join(root,name),path.join(source,name),{recursive:true,filter:p=>!['node_modules','dist','.artifacts'].includes(path.basename(p))});
 // Build with compiler dependencies, but no pre-existing outputs, beneath node_modules.
 await symlink(path.join(root,'node_modules'),path.join(source,'node_modules'),'dir');
 run('npm',['run','build'],source);
 const assets=[];
 async function verifyAssets(relative,output){
  for(const item of await readdir(path.join(source,relative),{withFileTypes:true})){
   const input=path.join(relative,item.name),emitted=path.join(output,item.name);
   if(item.isDirectory())await verifyAssets(input,emitted);
   else if(item.name.endsWith('.json')){
    assert.deepEqual(JSON.parse(await readFile(path.join(source,emitted),'utf8')),JSON.parse(await readFile(path.join(source,input),'utf8')),`Missing/changed JSON asset ${emitted}`);
    assets.push(emitted);
   }
  }
 }
 await verifyAssets('src','dist/src');
 for(const item of await readdir(path.join(source,'plugins'),{withFileTypes:true}))if(item.isDirectory())await verifyAssets('plugins/'+item.name+'/src','plugins/'+item.name+'/dist');
 await rm(path.join(source,'node_modules'));
 await rm(path.join(source,'dist'),{recursive:true});
 for(const item of await readdir(path.join(source,'plugins'),{withFileTypes:true}))if(item.isDirectory())await rm(path.join(source,'plugins',item.name,'dist'),{recursive:true,force:true});
 // A fresh Git dependency forces prepare instead of reusing a local built tarball.
 run('git',['init','--quiet','-b','main'],source);
 run('git',['add','.'],source);
 run('git',['-c','user.name=ArcanAI verification','-c','user.email=verification@example.invalid','-c','commit.gpgsign=false','-c','core.hooksPath=/dev/null','commit','--quiet','-m','Consumer installation fixture'],source);
 const revision=run('git',['rev-parse','HEAD'],source,true);
 const consumer=path.join(scratch,'consumer');await mkdir(consumer);
 await writeFile(path.join(consumer,'package.json'),JSON.stringify({name:'arcanai-clean-consumer',private:true,type:'module',dependencies:{arcanai:'git+'+pathToFileURL(source).href+'#'+revision}}));
 const store=manager==='pnpm'?run(manager,['store','path'],consumer,true):run(manager,['config','get','cache'],consumer,true);
 run(manager,manager==='npm'?['install','--no-audit','--no-fund']:['install','--reporter=append-only'],consumer);
 const pkg=JSON.parse(await readFile(path.join(root,'package.json'),'utf8'));
 const smoke=`import assert from 'node:assert/strict';\nconst modules=${JSON.stringify(Object.keys(pkg.exports).map(k=>k==='.'?'arcanai':'arcanai'+k.slice(1)))};\nfor(const name of modules)assert.ok(await import(name));\nconst {createArcanAI}=await import('arcanai');\nconst e=createArcanAI('off');e.register({id:'fixture',plugin:{id:'fixture',async execute(){return {text:'{\\"ok\\":true}',outputStatus:'complete'};}}});\nconst r=await e.generate({card:{schemaVersion:'1.0',id:'fixture',execution:{plugin:'fixture',instance:'fixture',model:'fixture'}},messages:[],structuredOutput:{mode:'prompted-json',schema:{type:'object',properties:{ok:{type:'boolean'}},required:['ok'],additionalProperties:false}}});\nassert.equal(r.structuredOutput.status,'valid');\nconsole.log('Installed public exports and structured-output validator passed');\n`;
 await writeFile(path.join(consumer,'verify.mjs'),smoke);run(process.execPath,['verify.mjs'],consumer);
 await writeFile(path.join(consumer,'verify.ts'),`import {createArcanAI,type ModelPlugin,type StructuredOutputRequest} from 'arcanai';
import {geminiGenerateContentPlugin} from 'arcanai/plugins/gemini';
const plugin:ModelPlugin=geminiGenerateContentPlugin({apiKey:'fixture-not-dispatched'});
const format:StructuredOutputRequest={mode:'prompted-json'};
const engine=createArcanAI('off');engine.register({id:'fixture',plugin});
void format;
`);
 await writeFile(path.join(consumer,'tsconfig.json'),JSON.stringify({compilerOptions:{target:'ES2022',module:'NodeNext',moduleResolution:'NodeNext',strict:true,noEmit:true,types:[],lib:['ES2022','DOM']},include:['verify.ts']}));
 run(process.execPath,[path.join(root,'node_modules/typescript/bin/tsc'),'-p','tsconfig.json'],consumer);

 console.log(JSON.stringify({manager,managerVersion:run(manager,['--version'],consumer,true),store,storeRelocated:false,nestedBuild:'passed',jsonAssets:assets.length,gitDependencyPrepare:'passed',installedPublicExports:Object.keys(pkg.exports).length,structuredValidation:'passed',consumerTypecheck:'passed',temporaryResources:'removed in finally'}));
} finally {await rm(scratch,{recursive:true,force:true});}
