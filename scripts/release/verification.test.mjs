import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { root, loadPlan, safeRelative } from './common.mjs';

test('release verification rejects changed artifact bytes before extraction/install and writes no successful receipt', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'arcanai-corrupt-candidate-'));
  try {
    await writeFile(path.join(dir, 'sdk.tgz'), 'changed archive bytes');
    const manifest = { schemaVersion: 1, publication: { approved: false, published: false }, packages: [{ id: 'sdk', filename: 'sdk.tgz', sha256: 'a'.repeat(64) }, { id: 'pi' }] };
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
