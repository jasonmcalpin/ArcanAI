import { createHash } from 'node:crypto';

/** JSON snapshots use sorted keys so property order does not change identity. */
export function digest(value) {
  const canonical = v => Array.isArray(v) ? v.map(canonical) : v && typeof v === 'object'
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, canonical(v[k])])) : v;
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}

/** Finite JSON-pointer projection. Never evaluates expressions or substitutes missing data. */
export function pointer(value, path) {
  if (path === '') return value;
  if (!path.startsWith('/')) throw new TypeError('Measurement pointer must be an RFC6901 JSON pointer');
  for (const key of path.slice(1).split('/').map(k => k.replaceAll('~1', '/').replaceAll('~0', '~'))) {
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, key)) return undefined;
    value = value[key];
  }
  return value;
}
