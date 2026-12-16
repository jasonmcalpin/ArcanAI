/** Builds/stages immutable npm tarballs and receipts. Contains no registry write operation. */
import { cp, mkdir, mkdtemp, readFile, writeFile, rm, lstat, rename } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { root, json, loadPlan, run, within, inventory, sha256 } from './common.mjs';
const args = process.argv.slice(2);
if (args.some(a => a !== '--allow-dirty')) throw new Error('Use npm run release:prepare [-- --allow-dirty]');
const plan = await loadPlan();
const status = await run('git', ['status', '--porcelain'], root, { quiet: true });
if (status && !args.includes('--allow-dirty')) throw new Error('Release source is dirty. Commit reviewed changes, or use --allow-dirty for explicitly non-release verification.');
const revision = await run('git', ['rev-parse', 'HEAD'], root, { quiet: true });
const sourceFiles = (await run('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], root, { quiet: true })).split('\0').filter(Boolean).sort();
const sourceTreeSha256 = sha256(JSON.stringify(await Promise.all(sourceFiles.map(async file => [file, sha256(await readFile(path.join(root, file)))]))));
const output = path.join(root, '.artifacts/releases', plan.packages.find(p => p.id === 'sdk').version, revision + (status ? '-dirty-' + sourceTreeSha256.slice(0, 12) : ''));
const parent = path.dirname(output);
await mkdir(parent, { recursive: true });
const lock = output + '.lock';
await mkdir(lock); // Exclusive reservation; never remove another invocation's lock.
let temporary, result, primary;
try {
  await writeFile(path.join(lock, 'owner.json'), JSON.stringify({ pid: process.pid, sourceRevision: revision, startedAt: new Date().toISOString() }) + '\n');
  try { await lstat(output); throw new Error(`Release output already exists; refusing to overwrite: ${output}`); }
  catch (cause) { if (cause.code !== 'ENOENT') throw cause; }
  await run('npm', ['run', 'build'], root);
  temporary = await mkdtemp(path.join(parent, '.prepare-'));
  const artifacts = path.join(temporary, 'artifacts');await mkdir(artifacts);
  const packages = [];
  for (const item of plan.packages) {
    const owner = path.join(root, item.source), stage = path.join(temporary, item.id);
    await mkdir(stage);
    for (const entry of item.include) await cp(await within(owner, entry), path.join(stage, entry), { recursive: true });
    const pkg = await json(path.join(owner, 'package.json'));
    if (pkg.name !== item.name) throw new Error(`Release package name would break existing identity: ${pkg.name}`);
    Object.assign(pkg, { version: item.version, private: true, license: plan.license,
      publishConfig: { access: 'public', tag: plan.channel, registry: 'https://registry.npmjs.org/' },
      repository: { type: 'git', url: 'git+https://github.com/jasonmcalpin/ArcanAI.git', ...(item.source === '.' ? {} : { directory: item.source }) },
      homepage: 'https://github.com/jasonmcalpin/ArcanAI#readme', bugs: { url: 'https://github.com/jasonmcalpin/ArcanAI/issues' } });
    delete pkg.scripts;delete pkg.devDependencies;delete pkg.workspaces;delete pkg.packageManager;
    pkg.files = [...item.include];
    if (item.optionalPeers) {
      pkg.peerDependencies = { ...pkg.peerDependencies, ...item.optionalPeers };
      pkg.peerDependenciesMeta = { ...pkg.peerDependenciesMeta, ...Object.fromEntries(Object.keys(item.optionalPeers).map(k => [k, { optional: true }])) };
    }
    for (const [name, id] of Object.entries(item.releaseDependencies ?? {})) {
      pkg.dependencies[name] = plan.packages.find(p => p.id === id).version;
    }
    await writeFile(path.join(stage, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
    const packed = JSON.parse(await run('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', artifacts], stage, { quiet: true }));
    if (packed.length !== 1) throw new Error('npm pack did not produce exactly one artifact');
    const entry = packed[0];const data = await readFile(path.join(artifacts, entry.filename));
    const integrity = 'sha512-' + createHash('sha512').update(data).digest('base64');
    if (integrity !== entry.integrity) throw new Error(`npm pack integrity disagreement: ${entry.filename}`);
    const repeat = path.join(temporary, 'repeat-' + item.id);await mkdir(repeat);
    await run('npm', ['pack', '--ignore-scripts', '--json', '--pack-destination', repeat], stage, { quiet: true });
    if (sha256(await readFile(path.join(repeat, entry.filename))) !== sha256(data)) throw new Error(`Repeated packing changed artifact bytes: ${entry.filename}`);
    packages.push({ id: item.id, name: pkg.name, version: pkg.version, filename: entry.filename, bytes: data.length,
      sha256: sha256(data), integrity, repeatedPackingIdentical: true, dependencies: pkg.dependencies ?? {}, exports: pkg.exports, files: await inventory(stage) });
  }
  const receipt = { schemaVersion: 1, sourceRevision: revision, sourceTreeSha256, dirty: !!status, planSha256: sha256(await readFile(path.join(root, 'release/plan.json'))),
    toolchain: { node: process.version, npm: await run('npm', ['--version'], root, { quiet: true }), platform: process.platform, arch: process.arch },
    owner: plan.owner, license: plan.license, licenseReview: plan.licenseReview, publication: { approved: false, published: false, blocked: true, registryOwnership: plan.registryOwnership,
      blockers: ['Explicit approval for these exact artifact digests is required', 'Registry name/scope ownership is unverified', 'Intellectual property review pending; MIT intended only, no license grant authorized', ...(status ? ['Dirty source is not eligible for publication'] : [])] }, packages };
  await writeFile(path.join(artifacts, 'manifest.json'), JSON.stringify(receipt, null, 2) + '\n');
  if (!status && await run('git', ['status', '--porcelain'], root, { quiet: true })) throw new Error('Source changed during preparation');
  if (revision !== await run('git', ['rev-parse', 'HEAD'], root, { quiet: true })) throw new Error('Source revision changed during preparation');
  await rename(artifacts, output);
  result = { output: path.relative(root, output), sourceRevision: revision, dirty: !!status, packages: packages.map(p => ({ name: p.name, version: p.version, sha256: p.sha256 })), license: plan.license, licenseReview: plan.licenseReview, publicationBlocked: true, publication: 'not approved; no packages published' };
} catch (cause) { primary = cause; }
const cleanup = await Promise.allSettled([...(temporary ? [rm(temporary, { recursive: true, force: true })] : []), rm(lock, { recursive: true })]);
const cleanupFailures = cleanup.filter(r => r.status === 'rejected').map(r => r.reason);
if (primary && cleanupFailures.length) throw new AggregateError([primary, ...cleanupFailures], 'Release preparation and cleanup failed', { cause: primary });
if (primary) throw primary;
if (cleanupFailures.length) throw new AggregateError(cleanupFailures, 'Release preparation completed, but cleanup was not confirmed');
console.log(JSON.stringify(result, null, 2));
