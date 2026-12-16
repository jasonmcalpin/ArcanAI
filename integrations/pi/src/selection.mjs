import { measurement } from './evidence.mjs';
import { taskCost } from './costs.mjs';
import { digest } from './snapshot.mjs';
export { digest, pointer } from './snapshot.mjs';

/** Consumer-owned filtering and lexicographic preference; no global score or authority. */
export function select({ catalog, candidates, policy, capabilities, availability, taskCosts = [], now = Date.now() }) {
  const byId = new Map(catalog.profiles.map(p => [p.id, p]));
  const results = candidates.map(candidate => {
    const rejected = [], notices = [], metrics = {};
    const reject = (code, detail) => rejected.push({ code, detail });
    const profile = byId.get(candidate.profileId);
    const state = availability[candidate.id] ?? { status: 'unknown', reason: 'No availability observation' };
    if (!candidate.authorized) reject('denied', 'Candidate is not operator-authorized');
    if (state.status !== 'available') reject(`runtime-${state.status}`, state.reason);
    if (!profile) reject('profile-missing', candidate.profileId);
    else {
      if (digest(profile) !== candidate.profileDigest) reject('profile-mismatch', 'Pinned BML profile changed');
      if (digest(candidate.card) !== candidate.cardDigest) reject('card-mismatch', 'Approved execution card changed');
      if (profile.model.modelId !== candidate.modelId || profile.model.revision !== candidate.modelRevision)
        reject('model-identity-mismatch', 'Model and upstream revision must match the BML profile');
      if (profile.evaluation?.outputBudgets?.length && !profile.evaluation.outputBudgets.includes(candidate.card.execution.options?.maxTokens)) reject('output-budget-mismatch', 'Approved output allocation differs from recorded evaluation budgets');
      const qualified = profile.currentQualification;
      if (!policy.evidenceStatuses.includes(qualified.status)) reject('evidence-status', qualified.status);
      if (qualified.contractStatus !== 'current-scorer') reject('scorer-stale', qualified.contractStatus ?? 'unknown');
      const last = Date.parse(profile.observationSummary.lastObservedAt);
      if (!Number.isFinite(last) || last > now || now - last > policy.maxEvidenceAgeMs)
        reject('evidence-stale', 'Observation date is missing, future-dated or exceeds policy age');
      if (profile.evidence.some(e => e.partial)) notices.push('partial-evidence');
      if (!qualified.sampleSize) notices.push('no-canonical-qualification-samples');
      // Each selector names a concrete profile field. No pooled machines, budgets or conditions.
      for (const rule of policy.measurements) {
        const projected = measurement(profile, catalog, rule);
        const raw = projected.value;
        const value = typeof raw === 'number' && Number.isFinite(raw) && raw >= 0 ? raw : null;
        metrics[rule.id] = { value, pointer: rule.pointer, unit: rule.unit, dimension: rule.dimension, reason: projected.reason, scope: projected.scope ?? null };
        if (value === null) {
          notices.push(`measurement-unavailable:${rule.id}`);
          if (rule.unavailable === 'reject') reject('measurement-unavailable', rule.id);
        } else if ((rule.minimum !== undefined && value < rule.minimum) ||
                   (rule.maximum !== undefined && value > rule.maximum)) reject('measurement-constraint', rule.id);
      }
    }
    for (const rule of policy.costRules ?? []) {
      const observation = taskCosts.find(t => rule.taskCostIds.includes(t.id) && t.profileId === candidate.profileId);
      const cost = observation ? taskCost(observation, rule.basis) : { amount: null, currency: null, reason: 'No matching task cost evidence' };
      const applicable = cost.currency === rule.currency && cost.amount !== null;
      metrics[rule.id] = { value: applicable ? cost.amount : null, dimension: 'cost', unit: rule.currency,
        basis: rule.basis, observationId: observation?.id ?? null, scope: observation?.task.scope ?? null, reason: cost.reason,
        enforcement: 'Recorded-task admission filter only; not a future spending limit' };
      if (!applicable) {
        notices.push(`measurement-unavailable:${rule.id}`);
        if (rule.unavailable === 'reject') reject('cost-unavailable', rule.id);
      } else if (rule.maximum !== undefined && cost.amount > rule.maximum) reject('recorded-task-budget', rule.id);
    }
    const view = capabilities[candidate.id];
    if (!view || view.error) reject('capabilities-unavailable', view?.error ?? 'Unregistered instance');
    else {
      if (view.model !== candidate.card.execution.model || view.plugin !== candidate.card.execution.plugin ||
          view.instance !== candidate.card.execution.instance) reject('execution-identity-mismatch', 'SDK instance/card disagreement');
      if (!Number.isSafeInteger(view.limits.allocatedContext) || view.limits.allocatedContext <= 0) reject('context-limit-unavailable', 'Pi requires a known allocated context');
      if (!Number.isSafeInteger(view.limits.maxOutputTokens) || view.limits.maxOutputTokens <= 0) reject('output-limit-unavailable', 'Pi requires a known output limit');
      else if (candidate.card.execution.options?.maxTokens > view.limits.maxOutputTokens) reject('output-limit-exceeded', 'Approved output allocation exceeds effective runtime limit');
      for (const name of policy.requiredCapabilities) {
        const supported = view.features[name]?.effective ?? 'unknown';
        if (supported !== 'supported') reject(`capability-${supported}`, name);
      }
      if (profile && typeof profile.execution.context === 'number' && view.limits.allocatedContext !== profile.execution.context) reject('context-identity-mismatch', 'Effective context differs from the recorded BML execution context');
      for (const [key, minimum] of Object.entries(policy.minimumLimits)) {
        const value = view.limits[key];
        if (value === undefined) reject('resource-unavailable', key);
        else if (value < minimum) reject('resource-constraint', key);
      }
    }
    return { id: candidate.id, profileId: candidate.profileId, availability: state, rejected, notices, metrics,
      capabilityState: view ?? null, eligible: rejected.length === 0 };
  });
  const eligible = results.filter(r => r.eligible);
  eligible.sort((a, b) => {
    for (const pref of policy.preferences) {
      const x = a.metrics[pref.measurement]?.value ?? null, y = b.metrics[pref.measurement]?.value ?? null;
      if (x === y) continue;
      if (x === null) return 1;
      if (y === null) return -1;
      return pref.direction === 'minimize' ? x - y : y - x;
    }
    return a.id.localeCompare(b.id, 'en');
  });
  return { revision: 'pi-evidence-selection-v1', policyId: policy.id, policyDigest: digest(policy),
    catalogDigest: digest(catalog), observedAt: new Date(now).toISOString(), selected: eligible[0]?.id ?? null,
    candidates: results, authority: 'Selection does not authorize tools, execution or model substitution',
    identityAssurance: 'Operator-pinned profile/card binding; not independent deployment attestation' };
}
