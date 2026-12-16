import path from 'node:path';
import { root, loadPlan, run } from './common.mjs';
const manager = process.argv[2];
if (!['npm', 'pnpm'].includes(manager)) throw new Error('Use node scripts/release/verify-current.mjs npm|pnpm');
const plan = await loadPlan();
const revision = await run('git', ['rev-parse', 'HEAD'], root, { quiet: true });
const bundle = path.join(root, '.artifacts/releases', plan.packages.find(p => p.id === 'sdk').version, revision);
await run(process.execPath, [path.join(root, 'scripts/release/verify.mjs'), '--bundle', bundle, '--manager', manager], root);
