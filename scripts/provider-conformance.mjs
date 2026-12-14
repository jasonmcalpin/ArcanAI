import { sourceProvenance } from './source-provenance.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { runPluginConformance } from '../dist/src/conformance/index.js';
import { fixtureHarness, fixtureProtocols } from './conformance/drivers.mjs';
const args=process.argv.slice(2);
if(args.includes('--help')) {console.log('Usage: npm run conformance -- [--protocol compatible|responses|anthropic|ollama|transformers|gemini] [--output directory]\nRuns controlled fixtures only; never contacts live providers.');process.exit(0);}
if(args.some((x,i)=>x.startsWith('--')&&x!=='--output'&&x!=='--protocol'))throw Error('Use --output <directory> [--protocol <name>]');
const output=args.includes('--output')?args[args.indexOf('--output')+1]:'.artifacts/conformance';
const selected=args.includes('--protocol')?[args[args.indexOf('--protocol')+1]]:fixtureProtocols;
if(selected.some(x=>!fixtureProtocols.includes(x)))throw Error('Unknown fixture protocol');
await mkdir(output,{recursive:true});
let failed=false;
for(const protocol of selected){
 const harness=fixtureHarness(protocol);harness.environment={...harness.environment,...await sourceProvenance()};
 const report=await runPluginConformance(harness);
 await writeFile(path.join(output,protocol+'.json'),JSON.stringify(report,null,2)+'\n');
 const counts=report.checks.reduce((r,c)=>(r[c.status]=(r[c.status]??0)+1,r),{});
 console.log(protocol,JSON.stringify(counts));
 failed ||= report.checks.some(c=>c.status==='failed'||c.status==='blocked');
}
if(failed)process.exitCode=1;
