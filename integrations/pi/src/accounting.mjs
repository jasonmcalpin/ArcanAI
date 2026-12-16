import { estimateCost } from './costs.mjs';

export const hasCacheHistory = history => history.some(m => m.role === 'assistant' && (m.usage?.cacheRead > 0 || m.usage?.cacheWrite > 0));

/** Pi's required numeric shape is a display compatibility projection, never evidence. */
export function accounting(result, pricing, history = []) {
  const u = result.usage ?? {};
  const exact = {
    inputTokens: u.inputTokens ?? null, outputTokens: u.outputTokens ?? null,
    totalTokens: u.totalTokens ?? null, cachedInputTokens: u.cachedInputTokens ?? null,
    reasoningTokens: u.reasoningTokens ?? null, cacheWriteTokens: null,
  };
  const known = n => Number.isSafeInteger(n) && n >= 0;
  // A successful turn without these counts can mislead Pi compaction. Never publish it as success.
  const input = known(u.inputTokens) ? u.inputTokens : null;
  const output = known(u.outputTokens) ? u.outputTokens : null;
  const total = input !== null && output !== null ? input + output : null;
  const problems = [];
  if (total === null || !Number.isSafeInteger(total)) problems.push('Pi context accounting requires measured input and output tokens');
  if (known(u.totalTokens) && total !== u.totalTokens) problems.push('Provider total differs from input plus output; Pi context accounting cannot be established');
  const cached = known(u.cachedInputTokens) ? u.cachedInputTokens : null;
  if (cached !== null && (input === null || cached > input)) problems.push('Invalid provider cached-input accounting');
  // Pi cache statistics retain earlier reported cache activity, even across model handoff.
  // With unknown splits such a history would fabricate cache misses/pricing estimates.
  if (hasCacheHistory(history))
    problems.push('Pi cache-history analysis requires cache-write accounting unavailable in this integration');
  if (cached !== null && cached > 0)
    problems.push('Pi cache-history analysis for active caching is blocked until cache-write accounting is representable');
  const estimate = result.status && result.status !== 'success'
    ? { amount: null, currency: pricing?.currency ?? null, kind: pricing?.kind ?? 'unknown', pricingId: pricing?.id ?? null, pricingRevision: pricing?.revision ?? null, formula: null, reason: 'Failed/ambiguous execution does not establish complete request cost; partial measured usage is retained' }
    : estimateCost(pricing, exact);
  const costKnown = estimate.amount !== null && estimate.currency === 'USD';
  // Per-bucket costs cannot be fabricated from an unknown cache split. Only total is an estimate.
  const price = costKnown ? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: estimate.amount } : null;
  const usage = {
    input: input ?? 0, output: output ?? 0, cacheRead: 0, cacheWrite: 0, totalTokens: total ?? 0,
    ...(known(u.reasoningTokens) ? { reasoning: u.reasoningTokens } : {}),
    cost: price ?? { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
  };
  return { exact, usage, problems,
    cost: price?.total ?? null, reportedCharge: { amount: null, currency: null, source: null }, pricing: costKnown ? pricing : null, estimatedCost: estimate,
    incomplete: true,
    placeholders: [...(input === null ? ['input'] : []), ...(output === null ? ['output'] : []), ...(total === null ? ['totalTokens'] : []), 'cacheWrite', 'cost-breakdown', ...(cached === null ? ['cacheRead'] : []), ...(!costKnown ? ['cost'] : [])],
    warning: 'Pi accounting is incomplete: numeric display placeholders are not measured zero. Do not use Pi totals for budgets, pricing, cache analysis or qualification. Nullable diagnostics are authoritative.' };
}
