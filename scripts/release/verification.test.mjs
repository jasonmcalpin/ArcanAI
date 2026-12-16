import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm, readdir, mkdir, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { root, loadPlan, validatePlan, safeRelative, inventory, sha256, run } from './common.mjs';

test('release verification rejects changed artifact bytes before extraction/install and writes no successful receipt', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'arcanai-corrupt-candidate-'));
  try {
    await writeFile(path.join(dir, 'sdk.tgz'), 'changed archive bytes');
    const manifest = { schemaVersion: 1, license: 'UNLICENSED', licenseReview: { status: 'pending-ip-review', intendedLicense: 'MIT', grantAuthorized: false }, publication: { approved: false, published: false, blocked: true }, packages: [{ id: 'sdk', filename: 'sdk.tgz', sha256: 'a'.repeat(64) }, { id: 'pi' }] };
    await writeFile(path.join(dir, 'manifest.json'), JSON.stringify(manifest));
    const result = spawnSync(process.execPath, ['scripts/release/verify.mjs', '--bundle', dir, '--manager', 'npm'], { cwd: root, encoding: 'utf8' });
    assert.notEqual(result.status, 0);assert.match(result.stderr, /Artifact digest mismatch/);
    assert.deepEqual((await readdir(dir)).sort(), ['manifest.json', 'sdk.tgz']);
  } finally { await rm(dir, { recursive: true }); }
});

test('release inputs reject traversal and plans retain explicit approval and licensing state', async () => {
  for (const value of ['../outside', '/outside', 'docs/../../outside', 'a\nfile']) assert.throws(() => safeRelative(value), /Unsafe release path/);
  const plan = await loadPlan();
  assert.equal(plan.publicationApprovalRequired, true);
  assert.equal(plan.registryOwnership, 'unverified');
  assert.equal(plan.license === 'UNLICENSED', plan.licenseFile === null);
});

test('known upstream type failures remain blocked and owned or new failures are rejected', async () => {
  const { assessTypeDiagnostics } = await import('./type-limitations.mjs');
  const known = { file: 'node_modules/@earendil-works/pi-ai/dist/providers/example.models.d.ts', code: 1543, message: 'JSON import requires an attribute' };
  assert.equal(assessTypeDiagnostics('piNodeNext', [known]).status, 'blocked');
  assert.deepEqual(assessTypeDiagnostics('piNodeNext', [known]).diagnostics, [known]);
  assert.throws(() => assessTypeDiagnostics('piNodeNext', [{ ...known, file: 'node_modules/@arcanai/pi-integration/types/integration.d.ts' }]), /Unexpected/);
  assert.throws(() => assessTypeDiagnostics('piNodeNext', [{ ...known, code: 2322 }]), /Unexpected/);
  assert.equal(assessTypeDiagnostics('piNodeNext', []).status, 'passed');
  const pnpm = { ...known, file: 'node_modules/.pnpm/@earendil-works+pi-ai@1.10.0/node_modules/@earendil-works/pi-ai/dist/providers/example.models.d.ts' };
  assert.equal(assessTypeDiagnostics('piNodeNext', [pnpm]).status, 'blocked');
  assert.deepEqual(assessTypeDiagnostics('piNodeNext', [pnpm]).diagnostics, [pnpm]);
});


test('type diagnostics resolve consumer roots through temporary-directory symlinks', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'arcanai-type-path-'));
  try {
    const consumer = path.join(dir, 'consumer'), alias = path.join(dir, 'alias');
    await mkdir(path.join(consumer, 'node_modules/fixture'), { recursive: true });
    await writeFile(path.join(consumer, 'node_modules/fixture/package.json'), JSON.stringify({ name: 'fixture', types: 'index.d.ts' }));
    await writeFile(path.join(consumer, 'node_modules/fixture/index.d.ts'), 'export const value: MissingUpstreamType;');
    await writeFile(path.join(consumer, 'example.ts'), "import {value} from 'fixture'; void value;");
    await writeFile(path.join(consumer, 'tsconfig.json'), JSON.stringify({ compilerOptions: { module: 'NodeNext', moduleResolution: 'NodeNext', types: [], noLib: true, noEmit: true, skipLibCheck: false }, files: ['example.ts'] }));
    await symlink(consumer, alias, 'dir');
    const result = spawnSync(process.execPath, ['scripts/release/type-profile.mjs', path.join(alias, 'tsconfig.json')], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const diagnostic = JSON.parse(result.stdout).find(d => d.code === 2304);
    assert.equal(diagnostic.file, 'node_modules/fixture/index.d.ts');
  } finally { await rm(dir, { recursive: true }); }
});


test('pending IP review permits preparation but rejects a license grant or assumed approval', async () => {
  const plan = await loadPlan();
  assert.equal(plan.license, 'UNLICENSED');
  assert.equal(plan.licenseFile, null);
  assert.deepEqual(plan.licenseReview, { status: 'pending-ip-review', intendedLicense: 'MIT', grantAuthorized: false });
  for (const amend of [
    p => { p.license = 'MIT'; },
    p => { p.licenseFile = 'LICENSE'; },
    p => { p.licenseReview.grantAuthorized = true; },
    p => { p.licenseReview.status = 'approved'; },
    p => { delete p.licenseReview; },
  ]) {
    const changed = structuredClone(plan);amend(changed);
    await assert.rejects(() => validatePlan(changed), /Invalid release plan/);
  }
});


test('release verification rejects a publishable review archive before installing dependencies', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'arcanai-license-hold-'));
  try {
    const stage = path.join(dir, 'payload/package');await mkdir(stage, { recursive: true });
    await writeFile(path.join(stage, 'package.json'), JSON.stringify({ name: 'arcanai', version: '0.1.0-rc.1', private: false, license: 'UNLICENSED', exports: { '.': { default: './index.mjs' } } }));
    await writeFile(path.join(stage, 'index.mjs'), 'export const fixture = true;');
    const archive = path.join(dir, 'sdk.tgz');
    await run('tar', ['-czf', archive, '-C', path.join(dir, 'payload'), 'package'], dir, { quiet: true });
    const data = await readFile(archive), plan = await loadPlan();
    const manifest = { schemaVersion: 1, license: plan.license, licenseReview: plan.licenseReview,
      publication: { approved: false, published: false, blocked: true },
      packages: [{ id: 'sdk', name: 'arcanai', version: '0.1.0-rc.1', filename: 'sdk.tgz', sha256: sha256(data),
        integrity: 'sha512-' + createHash('sha512').update(data).digest('base64'), files: await inventory(stage) }, { id: 'pi' }] };
    await writeFile(path.join(dir, 'manifest.json'), JSON.stringify(manifest));
    const result = spawnSync(process.execPath, ['scripts/release/verify.mjs', '--bundle', dir, '--manager', 'npm'], { cwd: root, encoding: 'utf8' });
    assert.notEqual(result.status, 0);assert.match(result.stderr, /Review artifacts must retain their npm publication guard/);
    assert.ok(!(await readdir(dir)).some(f => f.startsWith('verification-')));
  } finally { await rm(dir, { recursive: true }); }
});
