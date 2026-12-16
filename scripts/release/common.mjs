import { readFile, readdir, lstat, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
export const root = fileURLToPath(new URL('../../', import.meta.url));
export const sha256 = value => createHash('sha256').update(value).digest('hex');
export async function json(filename) { return JSON.parse(await readFile(filename, 'utf8')); }
export async function run(command, args, cwd, { quiet = false, env = process.env } = {}) {
  const child = spawn(command, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '', stderr = '';
  child.stdout.on('data', b => { stdout += b; if (!quiet) process.stdout.write(b); });
  child.stderr.on('data', b => { stderr += b; if (!quiet) process.stderr.write(b); });
  const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); });
  if (code !== 0) throw new Error(`${command} ${args.join(' ')} failed (${code})\n${stdout.slice(-4000)}\n${stderr.slice(-4000)}`);
  return stdout.trim();
}
export function safeRelative(value) {
  if (!value || /[\x00-\x1f\x7f]/.test(value) || path.isAbsolute(value) || value.split(/[\\/]/).some(p => p === '..' || p === '')) throw new Error(`Unsafe release path: ${value}`);
  return value;
}
export async function loadPlan() {
  const plan = await json(path.join(root, 'release/plan.json'));
  const schema = await json(path.join(root, 'release/plan.schema.json'));
  const ajv = new Ajv({ allErrors: true, strict: false });
  const valid = ajv.compile(schema);
  if (!valid(plan)) throw new Error(`Invalid release plan: ${ajv.errorsText(valid.errors)}`);
  if (new Set(plan.packages.map(p => p.id)).size !== plan.packages.length || new Set(plan.packages.map(p => p.name)).size !== plan.packages.length) throw new Error('Duplicate release package identities');
  for (const item of plan.packages) {
    for (const entry of item.include) safeRelative(entry);
    for (const dependency of Object.values(item.releaseDependencies ?? {})) if (!plan.packages.some(p => p.id === dependency)) throw new Error(`Unknown release dependency: ${dependency}`);
  }
  if ((plan.license === 'UNLICENSED') !== (plan.licenseFile === null)) throw new Error('Release license declaration and license file disagree');
  return plan;
}
export async function inventory(directory, prefix = '') {
  const result = [];
  for (const entry of await readdir(path.join(directory, prefix), { withFileTypes: true })) {
    const relative = path.posix.join(prefix, entry.name);
    const full = path.join(directory, relative);
    const stat = await lstat(full);
    if (stat.isSymbolicLink()) throw new Error(`Symlink in release payload: ${relative}`);
    if (stat.isDirectory()) result.push(...await inventory(directory, relative));
    else if (stat.isFile()) result.push({ path: relative, bytes: stat.size, sha256: sha256(await readFile(full)) });
    else throw new Error(`Unsupported release entry: ${relative}`);
  }
  return result.sort((a, b) => a.path.localeCompare(b.path, 'en'));
}
export async function within(directory, relative) {
  safeRelative(relative);
  const resolved = await realpath(path.join(directory, relative));
  if (!resolved.startsWith(await realpath(directory) + path.sep)) throw new Error(`Release source escapes its owner: ${relative}`);
  return resolved;
}
