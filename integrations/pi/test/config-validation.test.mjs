import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadConfiguration, validateConfiguration } from '../src/config.mjs';
import { digest } from '../src/selection.mjs';
import { fixture } from './helpers.mjs';

const costExample = () => loadConfiguration(fileURLToPath(new URL('../examples/cost-config.json', import.meta.url)));
const validate = data => validateConfiguration(data.config, data.catalog, data.pricing, data.taskCosts);

test('recorded estimates must use their referenced snapshot currency, including zero and unavailable amounts', async t => {
  for (const amount of [0.000028, 0, null]) {
    await t.test(`reject mismatched currency with amount ${amount}`, async () => {
      const data = await costExample();
      const estimate = data.taskCosts[0].attempts[0].estimatedCost;
      estimate.amount = amount;
      estimate.currency = 'EUR';
      // Approve the changed document digest to exercise semantic validation, not the digest gate.
      data.config.taskCostsDigest = digest(data.taskCosts);
      assert.throws(() => validate(data), /estimate currency.*pricing snapshot/i);
      assert.equal(estimate.currency, 'EUR');
      assert.equal(estimate.amount, amount);
      estimate.currency = 'USD';
      data.config.taskCostsDigest = digest(data.taskCosts);
      assert.doesNotThrow(() => validate(data));
    });
  }

  await t.test('matching non-USD estimates and independently reported charge currencies remain valid', async () => {
    const data = await costExample();
    const snapshot = data.pricing.snapshots[0];
    const attempt = data.taskCosts[0].attempts[0];
    snapshot.currency = 'EUR';
    attempt.estimatedCost.currency = 'EUR';
    attempt.estimatedCost.pricingDigest = digest(snapshot);
    attempt.reportedCharge.currency = 'GBP';
    attempt.reportedCharge.amount = 0.01;
    data.config.pricingDigest = digest(data.pricing);
    data.config.taskCostsDigest = digest(data.taskCosts);
    assert.doesNotThrow(() => validate(data));
    assert.equal(attempt.reportedCharge.currency, 'GBP');
  });

  await t.test('an unavailable estimate without an available snapshot stays unavailable', async () => {
    const data = await costExample();
    const estimate = data.taskCosts[0].attempts[0].estimatedCost;
    Object.assign(estimate, { amount: null, currency: 'EUR', pricingId: 'unavailable', pricingDigest: 'a'.repeat(64) });
    data.config.taskCostsDigest = digest(data.taskCosts);
    assert.doesNotThrow(() => validate(data));
    assert.equal(estimate.amount, null);
  });
});

test('each policy has one identifier namespace for measurement and cost rules', async t => {
  const costRule = id => ({ id, basis: 'estimatedCost', taskCostIds: ['unavailable'], currency: 'USD', unavailable: 'reject' });
  for (const kind of ['measurement', 'cost', 'cross-kind']) {
    await t.test(`reject duplicate ${kind} rule IDs`, async () => {
      const data = await fixture();
      const policy = data.config.policies[0];
      if (kind === 'measurement') policy.measurements.push(structuredClone(policy.measurements[0]));
      else if (kind === 'cost') policy.costRules = [costRule('budget'), costRule('budget')];
      else policy.costRules = [costRule(policy.measurements[0].id)];
      assert.throws(() => validate(data), /Duplicate .* IDs/);
    });
  }

  await t.test('distinct rules and identifier reuse in a separate policy remain valid', async () => {
    const data = await fixture();
    const policy = data.config.policies[0];
    policy.costRules = [costRule('budget'), costRule('other-budget')];
    policy.preferences.push({ measurement: 'budget', direction: 'minimize' });
    data.config.policies.push({ ...structuredClone(policy), id: 'second-policy' });
    assert.doesNotThrow(() => validate(data));
  });
});
