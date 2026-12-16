import { digest, pointer } from './snapshot.mjs';

/** A reliability interval is conditional on its exact WP5 condition, never a model-wide probability. */
export function measurement(profile, catalog, rule) {
  if (rule.source === 'reliability-study') {
    const study = catalog.reliability?.find(s => s.id === rule.studyId);
    const condition = study?.conditions?.find(c => c.conditionDigest === rule.conditionDigest);
    const c = condition?.condition;
    const identity = [c?.model?.id, c?.model?.revision, c?.model?.quantization, c?.model?.adapter?.compatibilityProfileId, c?.runtime?.engine, c?.runtime?.engineVersion, c?.runtime?.configurationId, c?.runtime?.accelerator, c?.dependency?.arcanai];
    const unknownIdentity = identity.some(v => typeof v !== 'string' || !v.trim() || /^(unknown|unavailable|not-recorded)$/i.test(v)) || !c?.runtime?.hardware || Object.keys(c.runtime.hardware).length === 0 || !Number.isSafeInteger(c?.runtime?.context) || !Number.isSafeInteger(c?.budget);
    const incompatible = unknownIdentity || !c || digest(c) !== condition.conditionDigest ||
      c.model?.id !== profile.model.modelId || c.model?.revision !== profile.model.revision ||
      c.model?.quantization !== profile.execution.dtype ||
      c.model?.adapter?.compatibilityProfileId !== profile.protocol.profileId ||
      ['engine', 'engineVersion', 'configurationId', 'context', 'accelerator'].some(k => c.runtime?.[k] !== profile.execution[k]) ||
      digest(c.runtime?.hardware ?? null) !== digest(profile.execution.declaredHardware ?? null) ||
      c.dependency?.arcanai !== profile.evaluation?.executionDependency ||
      !profile.evaluation?.outputBudgets?.includes(c.budget);
    if (incompatible) return { value: null, reason: 'Reliability condition identity is incompatible or unavailable' };
    const stratum = condition.strata?.find(s => s.id === rule.stratumId);
    if (!stratum || stratum.unmeasured !== 0 || stratum.measured < stratum.planned || condition.publishedJobs !== condition.plannedJobs)
      return { value: null, reason: 'Reliability coverage is incomplete' };
    return { value: pointer(stratum, rule.pointer), reason: null, scope: study.interpretation,
      studyDigest: study.studyDigest, conditionDigest: condition.conditionDigest };
  }
  if (rule.dimension === 'reliability') {
    const index = /^\/currentQualification\/testCollections\/(\d+)\//.exec(rule.pointer)?.[1];
    const qualification = index === undefined ? undefined : profile.currentQualification.testCollections?.[Number(index)]?.qualification;
    if (qualification?.completeRequiredCoverage !== true) return { value: null, reason: 'Required qualification coverage is incomplete or unverified' };
  }
  return { value: pointer(profile, rule.pointer), reason: null, scope: 'Exact recorded BML field; not a universal future-task guarantee' };
}
