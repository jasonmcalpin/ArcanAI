/** Consumer projections over versioned pricing and measured usage. Never reads Pi display usage. */
export function estimateCost(snapshot, usage, resources = {}, at = Date.now()) {
  const unavailable = reason => ({ amount: null, currency: snapshot?.currency ?? null, kind: snapshot?.kind ?? 'unknown',
    pricingId: snapshot?.id ?? null, pricingRevision: snapshot?.revision ?? null, formula: null, reason });
  if (!snapshot) return unavailable('No applicable pricing snapshot');
  const from = Date.parse(snapshot.provenance.effectiveFrom), until = snapshot.provenance.effectiveUntil === null ? Infinity : Date.parse(snapshot.provenance.effectiveUntil);
  if (!Number.isFinite(from) || (until !== Infinity && !Number.isFinite(until)) || at < from || at >= until) return unavailable('Pricing snapshot is outside its effective interval');
  const measured = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  if (snapshot.kind === 'unknown') return unavailable('Cost basis is explicitly unknown');
  if (snapshot.kind === 'subscription') {
    // A recurring fee/quota is not a marginal API rate. Only an explicit sourced marginal charge may be applied.
    const charge = snapshot.subscription?.marginalRequestCharge;
    return measured(charge) ? { amount: charge, currency: snapshot.currency, kind: snapshot.kind,
      pricingId: snapshot.id, pricingRevision: snapshot.revision, formula: 'sourced marginalRequestCharge per request', reason: null }
      : unavailable('Subscription fee/quota does not establish marginal request cost');
  }
  if (snapshot.kind === 'local' || snapshot.kind === 'self-hosted') {
    if (!snapshot.resources?.length) return unavailable('No resource accounting components declared; token usage is not infrastructure cost');
    let total = 0;
    for (const item of snapshot.resources) {
      const observation = resources[item.metric];
      if (!measured(item.ratePerUnit) || !observation || observation.unit !== item.unit || !measured(observation.value))
        return unavailable(`Resource measurement/rate unavailable: ${item.metric} (${item.unit})`);
      total += observation.value * item.ratePerUnit;
    }
    if (!Number.isFinite(total)) return unavailable('Resource estimate exceeded finite numeric range');
    return { amount: total, currency: snapshot.currency, kind: snapshot.kind, pricingId: snapshot.id,
      pricingRevision: snapshot.revision, formula: 'sum(measured resource quantity * sourced ratePerUnit)', reason: null };
  }
  const r = snapshot.apiRates;
  if (!r || !Number.isSafeInteger(usage.inputTokens) || usage.inputTokens < 0 || !Number.isSafeInteger(usage.outputTokens) || usage.outputTokens < 0 ||
      !measured(r.inputPerMillion) || !measured(r.outputPerMillion) || !measured(r.requestMinimum))
    return unavailable('API usage/rates/minimum charge are incomplete');
  let inputCost;
  // Unknown cache splits need not affect a price when all applicable input rates are identical.
  if (r.inputPerMillion === r.cachedInputPerMillion && r.inputPerMillion === r.cacheWritePerMillion)
    inputCost = usage.inputTokens * r.inputPerMillion;
  else {
    if (!measured(usage.cachedInputTokens) || !measured(usage.cacheWriteTokens) ||
        !measured(r.cachedInputPerMillion) || !measured(r.cacheWritePerMillion))
      return unavailable('Differential API pricing requires measured cache splits');
    const ordinary = usage.inputTokens - usage.cachedInputTokens - usage.cacheWriteTokens;
    if (ordinary < 0) return unavailable('Cache splits exceed aggregate input');
    inputCost = ordinary * r.inputPerMillion + usage.cachedInputTokens * r.cachedInputPerMillion + usage.cacheWriteTokens * r.cacheWritePerMillion;
  }
  const amount = Math.max(r.requestMinimum, (inputCost + usage.outputTokens * r.outputPerMillion) / 1e6);
  if (!Number.isFinite(amount)) return unavailable('API estimate exceeded finite numeric range');
  return { amount, currency: snapshot.currency,
    kind: snapshot.kind, pricingId: snapshot.id, pricingRevision: snapshot.revision,
    formula: 'max(requestMinimum, (uncachedInput*inputRate + cachedInput*cacheReadRate + cacheWrite*cacheWriteRate + output*outputRate)/1e6)', reason: null };
}

/** Task totals are unknown if any attempt is absent/partial or has unavailable cost. Failed attempts count. */
export function taskCost(observation, basis = 'estimatedCost') {
  const values = observation.attempts.map(a => a[basis]);
  if (!observation.task.complete || !values.length || observation.attempts.some(a => ['partial', 'unknown'].includes(a.status)) ||
      values.some(v => !v || v.amount === null || !Number.isFinite(v.amount) || v.amount < 0) ||
      new Set(values.map(v => v.currency)).size !== 1)
    return { amount: null, currency: values[0]?.currency ?? null, reason: 'Task cost coverage is incomplete or currencies differ' };
  return { amount: values.reduce((n, v) => n + v.amount, 0), currency: values[0].currency,
    reason: null, scope: observation.task.scope, basis, attempts: values.length };
}
