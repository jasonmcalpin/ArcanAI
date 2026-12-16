/** Verifies candidate bytes and real consumer installs. Never writes to a package registry. */
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { root, json, run, inventory, safeRelative, sha256 } from './common.mjs';
import { assessTypeDiagnostics } from './type-limitations.mjs';
const args = process.argv.slice(2);
if (args.length !== 4 || args[0] !== '--bundle' || args[2] !== '--manager' || !['npm', 'pnpm'].includes(args[3])) throw new Error('Use npm run release:verify -- --bundle PATH --manager npm|pnpm');
const bundle = path.resolve(args[1]), manager = args[3];
const manifest = await json(path.join(bundle, 'manifest.json'));
assert.equal(manifest.schemaVersion, 1);
assert.equal(manifest.publication.approved, false, 'This verifier accepts unapproved candidates only');
assert.equal(manifest.publication.published, false);
assert.equal(manifest.publication.blocked, true, 'Publication must remain blocked');
assert.equal(manifest.license, 'UNLICENSED', 'IP review does not authorize a license grant');
assert.deepEqual(manifest.licenseReview, { status: 'pending-ip-review', intendedLicense: 'MIT', grantAuthorized: false });
assert.deepEqual(manifest.packages.map(p => p.id).sort(), ['pi', 'sdk']);
const scratch = await mkdtemp(path.join(tmpdir(), 'arcanai-release-consumer-'));
let primary, result;
try {
  const extracted = new Map();
  for (const item of manifest.packages) {
    safeRelative(item.filename);
    if (path.basename(item.filename) !== item.filename || !item.filename.endsWith('.tgz')) throw new Error('Artifact filename must be a tarball basename');
    const archive = path.join(bundle, item.filename), data = await readFile(archive);
    assert.equal(sha256(data), item.sha256, 'Artifact digest mismatch: ' + item.filename);
    assert.equal('sha512-' + createHash('sha512').update(data).digest('base64'), item.integrity);
    const names = (await run('tar', ['-tzf', archive], scratch, { quiet: true })).split('\n');
    for (const name of names) {
      if (!name.startsWith('package/')) throw new Error('Archive entry outside npm package root');
      safeRelative(name.replace(/\/$/, ''));
    }
    const types = (await run('tar', ['-tvzf', archive], scratch, { quiet: true })).split('\n');
    if (types.some(line => !/^[-d]/.test(line))) throw new Error('Archive contains a symlink or unsupported entry');
    const destination = path.join(scratch, item.id);await mkdir(destination);
    await run('tar', ['-xzf', archive, '-C', destination], scratch, { quiet: true });
    const packageRoot = path.join(destination, 'package');
    assert.deepEqual(await inventory(packageRoot), item.files, 'Packed file inventory differs from the staged package');
    const pkg = await json(path.join(packageRoot, 'package.json'));
    assert.equal(pkg.name, item.name);assert.equal(pkg.version, item.version);assert.equal(pkg.private, true, 'Review artifacts must retain their npm publication guard');
    assert.equal(pkg.license, manifest.license);assert.equal(pkg.scripts, undefined);assert.equal(pkg.workspaces, undefined);
    assert.ok(!item.files.some(f => /^LICENSE(?:\.|$)/i.test(f.path)), 'No SDK/Pi license grant may be packaged pending IP review');
    const forbidden = ['git+', 'github:', 'file:', 'workspace:'];
    for (const spec of Object.values(pkg.dependencies ?? {})) if (forbidden.some(prefix => spec.startsWith(prefix))) throw new Error('Non-registry dependency in release artifact');
    for (const entry of Object.values(pkg.exports)) {
      for (const target of Object.values(entry)) await access(path.join(packageRoot, target));
    }
    extracted.set(item.id, { item, pkg, packageRoot, archive });
  }
  const sdk = extracted.get('sdk'), pi = extracted.get('pi');
  assert.ok(sdk && pi, 'SDK and Pi artifacts are both required');
  assert.equal(pi.pkg.dependencies[sdk.pkg.name], sdk.pkg.version);
  assert.ok(!Object.keys({ ...sdk.pkg.dependencies, ...sdk.pkg.peerDependencies }).some(k => k.includes('pi-')), 'SDK must not depend on Pi');
  assert.ok(!sdk.item.files.some(f => /^(integrations|test|release|scripts)\//.test(f.path)), 'Consumer integration/tests/release tooling leaked into SDK');
  const consumer = path.join(scratch, 'consumer');await mkdir(consumer);
  const localSdk = 'file:' + sdk.archive, localPi = 'file:' + pi.archive;
  // Public manifests keep exact registry versions. Only this unpublished-candidate consumer uses an override.
  await writeFile(path.join(consumer, 'package.json'), JSON.stringify({ name: 'arcanai-candidate-consumer', private: true, type: 'module',
    dependencies: { [sdk.pkg.name]: localSdk, [pi.pkg.name]: localPi },
    ...(manager === 'npm' ? { overrides: { [sdk.pkg.name]: '$' + sdk.pkg.name } } : { pnpm: { overrides: { [sdk.pkg.name]: localSdk } } }) }, null, 2));
  await run(manager, manager === 'npm' ? ['install', '--ignore-scripts', '--no-audit', '--no-fund'] : ['install', '--ignore-scripts', '--reporter=append-only'], consumer);
  const sdkRoot = path.join(consumer, 'node_modules', sdk.pkg.name), piRoot = path.join(consumer, 'node_modules', ...pi.pkg.name.split('/'));
  for (const { pkg, item } of [sdk, pi]) {
    const installed = pkg.name === sdk.pkg.name ? sdkRoot : piRoot;
    for (const file of item.files) assert.equal(sha256(await readFile(path.join(installed, file.path))), file.sha256, 'Installed file changed: ' + file.path);
  }
  const imports = [...Object.keys(sdk.pkg.exports).map(key => key === '.' ? sdk.pkg.name : sdk.pkg.name + key.slice(1)),
    ...Object.keys(pi.pkg.exports).map(key => key === '.' ? pi.pkg.name : pi.pkg.name + key.slice(1))];
  await writeFile(path.join(consumer, 'imports.mjs'), `import assert from 'node:assert/strict';\nfor (const name of ${JSON.stringify(imports)}) assert.ok(await import(name));\nconsole.log('All public ESM imports passed');\n`);
  await run(process.execPath, ['imports.mjs'], consumer);
  for (const example of ['quickstart.mjs', 'streaming.mjs']) await run(process.execPath, [path.join(sdkRoot, 'examples/sdk', example)], consumer);
  await run(process.execPath, [path.join(sdkRoot, 'examples/plugins/verify-reference.mjs')], consumer, { quiet: true });
  const server = spawn(process.execPath, [path.join(piRoot, 'examples/demo-server.mjs')], { cwd: consumer, stdio: ['ignore', 'pipe', 'pipe'] });
  let serverError = '';
  server.stderr.on('data', b => { serverError += b; });
  let exampleFailure;
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Pi fixture startup timed out')), 10000);
      server.once('error', error => { clearTimeout(timeout);reject(error); });
      server.stdout.once('data', () => { clearTimeout(timeout);resolve(); });
      server.once('exit', code => { clearTimeout(timeout);reject(new Error('Pi fixture exited before readiness: ' + code + ' ' + serverError)); });
    });
    for (const config of ['config.json', 'cost-config.json']) await run(process.execPath, [path.join(piRoot, 'examples/session.mjs'), path.join(piRoot, 'examples', config)], consumer, { quiet: true });
  } catch (cause) { exampleFailure = cause; }
  finally {
    const stopped = new Promise(resolve => { if (server.exitCode !== null || server.signalCode !== null || server.pid === undefined) resolve(); else server.once('exit', resolve); });
    server.kill('SIGTERM');
    const timeout = setTimeout(() => server.kill('SIGKILL'), 5000);
    await stopped;clearTimeout(timeout);
  }
  if (exampleFailure) throw exampleFailure;
  // Minimal HTTP/Pi consumers should not acquire the optional embedded model runtime.
  let optionalAbsent = false;
  try { await access(path.join(consumer, 'node_modules/@huggingface/transformers')); }
  catch (cause) { if (cause.code !== 'ENOENT') throw cause; optionalAbsent = true; }
  assert.ok(optionalAbsent, 'Optional Transformers runtime installed in minimal consumer');
  await run(manager, manager === 'npm' ? ['install', '--ignore-scripts', '--no-audit', '--no-fund', '@types/node@22'] : ['add', '--ignore-scripts', '@types/node@22'], consumer);
  const typed = `import {createArcanAI,type ModelPlugin,type GenerateResult} from 'arcanai';
import {readModelCards} from 'arcanai/node/cards';
import {ollamaPlugin} from 'arcanai/plugins/ollama';
import {openAICompatiblePlugin} from 'arcanai/plugins/openai-compatible';
import {openAIResponsesPlugin} from 'arcanai/plugins/openai';
import {anthropicMessagesPlugin} from 'arcanai/plugins/anthropic';
import {geminiGenerateContentPlugin} from 'arcanai/plugins/gemini';
import {runPluginConformance} from 'arcanai/conformance';
const engine=createArcanAI('off');const plugin:ModelPlugin=ollamaPlugin({endpoint:'http://127.0.0.1:1'});engine.register({id:'typed',plugin});
void [readModelCards,openAICompatiblePlugin,openAIResponsesPlugin,anthropicMessagesPlugin,geminiGenerateContentPlugin,runPluginConformance];
`;
  await writeFile(path.join(consumer, 'verify.ts'), typed);
  await writeFile(path.join(consumer, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext', strict: true, noEmit: true, skipLibCheck: false, types: ['node'], lib: ['ES2022', 'DOM'] }, include: ['verify.ts'] }));
  await run(process.execPath, [path.join(root, 'node_modules/typescript/bin/tsc'), '-p', 'tsconfig.json'], consumer);
  const piTyped = `import {createIntegration} from '@arcanai/pi-integration';
import {digest,select,type SelectionDecision} from '@arcanai/pi-integration/selection';
import {estimateCost,taskCost,type CostEstimate} from '@arcanai/pi-integration/costs';
const decision:Promise<SelectionDecision>=createIntegration({config:{},catalog:{}}).decision('example');
const cost:CostEstimate=estimateCost(null,{});void [digest,select,taskCost,cost,decision];
`;
  await writeFile(path.join(consumer, 'pi.ts'), piTyped);
  const piConfig = { compilerOptions: { target: 'ES2024', resolveJsonModule: true, module: 'Node16', moduleResolution: 'Node16', strict: true, noEmit: true, skipLibCheck: false, types: ['node'], lib: ['ES2024', 'DOM'] }, include: ['pi.ts'] };
  await writeFile(path.join(consumer, 'tsconfig.pi.json'), JSON.stringify(piConfig));
  await run(process.execPath, [path.join(root, 'node_modules/typescript/bin/tsc'), '-p', 'tsconfig.pi.json'], consumer);
  await writeFile(path.join(consumer, 'tsconfig.pi-nodenext.json'), JSON.stringify({ ...piConfig, compilerOptions: { ...piConfig.compilerOptions, module: 'NodeNext', moduleResolution: 'NodeNext' } }));
  async function typeProfile(config, profile) {
    const diagnostics = JSON.parse(await run(process.execPath, [path.join(root, 'scripts/release/type-profile.mjs'), path.join(consumer, config)], consumer, { quiet: true }));
    const assessment = assessTypeDiagnostics(profile, diagnostics);
    if (assessment.status === 'blocked') console.warn(`${profile}: blocked by upstream declarations; ${diagnostics.length} diagnostics retained in receipt. See docs/SUPPORT.md.`);
    return assessment;
  }
  const piNodeNext = await typeProfile('tsconfig.pi-nodenext.json', 'piNodeNext');
  // Type-only verification of the optional runtime, with its declared peer explicitly installed. No weights are loaded.
  await run(manager, manager === 'npm' ? ['install', '--ignore-scripts', '--no-audit', '--no-fund', '@huggingface/transformers@4.3.2', '@types/node@22'] : ['add', '--ignore-scripts', '@huggingface/transformers@4.3.2', '@types/node@22'], consumer);
  await writeFile(path.join(consumer, 'embedded.ts'), `import {loadTransformersJsInstance,transformersJsPlugin,type TransformersLoadOptions} from 'arcanai/plugins/transformersjs';\nconst options:TransformersLoadOptions={};void [loadTransformersJsInstance,transformersJsPlugin,options];\n`);
  await writeFile(path.join(consumer, 'tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'ES2022', module: 'NodeNext', moduleResolution: 'NodeNext', strict: true, noEmit: true, skipLibCheck: false, types: ['node'], lib: ['ES2022', 'DOM'] }, include: ['verify.ts', 'embedded.ts'] }));
  const optionalEmbeddedNodeNext = await typeProfile('tsconfig.json', 'optionalEmbeddedNodeNext');
  result = { schemaVersion: 1, sourceRevision: manifest.sourceRevision, manager,
    managerVersion: await run(manager, ['--version'], consumer, { quiet: true }), node: process.version, platform: process.platform,
    artifactDigests: Object.fromEntries(manifest.packages.map(p => [p.filename, p.sha256])), localUnpublishedDependencyOverride: true,
    fileInventories: 'verified before and after installation', esmImports: imports.length,
    consumerTypes: { sdkNodeNext: 'passed', piNode16: 'passed', piNodeNext, optionalEmbeddedNodeNext }, sdkExamples: 3, piSessionExamples: 2,
    optionalRuntimeAbsentInMinimalInstall: true, license: manifest.license, licenseReview: manifest.licenseReview, publicationBlocked: true, realModels: 'not run', published: false };
} catch (cause) { primary = cause; }
try { await rm(scratch, { recursive: true }); }
catch (cleanup) { if (primary) throw new AggregateError([primary, cleanup], 'Release verification and cleanup failed', { cause: primary }); throw cleanup; }
if (primary) throw primary;
const output = path.join(bundle, `verification-${manager}-${process.platform}-${process.version}.json`);
await writeFile(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ verified: true, receipt: output, ...result }, null, 2));
