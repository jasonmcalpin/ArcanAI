/** Explicit upstream-only blockers, not successful checks. New/owned diagnostics fail preparation verification. */
export function assessTypeDiagnostics(profile, diagnostics) {
  const allowed = profile === 'piNodeNext'
    ? d => /^node_modules\/@earendil-works\/pi-ai\/dist\/providers\/[^/]+\.models\.d\.ts$/.test(d.file ?? '') && d.code === 1543
    : profile === 'optionalEmbeddedNodeNext'
      ? d => (d.file === 'node_modules/@huggingface/tokenizers/types/index.d.ts' && d.code === 2834) ||
        (['node_modules/@huggingface/transformers/types/models/lfm2_vl/image_processing_lfm2_vl.d.ts', 'node_modules/@huggingface/transformers/types/models/mgp_str/processing_mgp_str.d.ts'].includes(d.file) && d.code === 2416) ||
        (d.file === 'node_modules/@huggingface/transformers/types/utils/dtypes.d.ts' && d.code === 2552) ||
        (d.file === 'node_modules/@huggingface/transformers/types/utils/maths.d.ts' && d.code === 2304)
      : () => false;
  const unexpected = diagnostics.filter(d => !allowed(d));
  if (unexpected.length) throw new Error(`Unexpected ${profile} declaration failures: ${JSON.stringify(unexpected)}`);
  return diagnostics.length ? { status: 'blocked', owner: profile === 'piNodeNext' ? 'Pi 1.10.0 published declarations' : 'Transformers.js 4.3.2 and transitive tokenizers declarations', diagnostics } : { status: 'passed' };
}
