import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
const root=new URL('../',import.meta.url);
/** Identify candidate source without claiming the uncommitted tree is a released revision. */
export async function sourceProvenance() {
 const hash=createHash('sha256');
 async function visit(relative) {
  const url=new URL(relative,root);
  for(const entry of (await readdir(url,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))) {
   const child=relative+entry.name;
   if(entry.isDirectory())await visit(child+'/');
   else if(/\.(ts|json|mjs)$/.test(entry.name)){const content=await readFile(new URL(child,root));hash.update(child+'\0'+content.length+'\0');hash.update(content);}
  }
 }
 await visit('src/');
 for(const entry of (await readdir(new URL('plugins/',root),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name)))
   if(entry.isDirectory())await visit('plugins/'+entry.name+'/src/');
 await visit('scripts/conformance/');
 hash.update(await readFile(new URL('package.json',root)));
 return {provenanceRevision:'source-sha256-v1',candidateSourceSha256:hash.digest('hex'),dependencyLockSha256:createHash('sha256').update(await readFile(new URL('package-lock.json',root))).digest('hex')};
}
