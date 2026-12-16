import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import Ajv from 'ajv/dist/2020.js';
import { parseModelCard } from 'arcanai';
import { digest } from './selection.mjs';
const ajv = new Ajv({ allErrors: true, strict: false });
const configSchema = JSON.parse(await readFile(new URL('../schemas/config.schema.json', import.meta.url), 'utf8'));
const catalogSchema = JSON.parse(await readFile(new URL('../schemas/bml-catalog.schema.json', import.meta.url), 'utf8'));
const pricingSchema = JSON.parse(await readFile(new URL('../schemas/pricing.schema.json', import.meta.url), 'utf8'));
const taskCostSchema = JSON.parse(await readFile(new URL('../schemas/task-cost.schema.json', import.meta.url), 'utf8'));
const validatePricing = ajv.compile(pricingSchema), validateTaskCost = ajv.compile(taskCostSchema);
const validateConfig = ajv.compile(configSchema), validateCatalog = ajv.compile(catalogSchema);
const ruleIsStudy = r => r.source === 'reliability-study';
export function validateConfiguration(config, catalog, pricing = { schemaVersion: 1, snapshots: [] }, taskCosts = []) {
  if (!validateConfig(config)) throw new TypeError(`Invalid Pi integration configuration: ${ajv.errorsText(validateConfig.errors)}`);
  if (!validateCatalog(catalog)) throw new TypeError(`Invalid BML catalog: ${ajv.errorsText(validateCatalog.errors)}`);
  if (!validatePricing(pricing)) throw new TypeError(`Invalid pricing snapshots: ${ajv.errorsText(validatePricing.errors)}`);
  for (const observation of taskCosts) if (!validateTaskCost(observation)) throw new TypeError(`Invalid task cost: ${ajv.errorsText(validateTaskCost.errors)}`);
  if (config.pricingDigest && digest(pricing) !== config.pricingDigest) throw new Error('Pricing digest mismatch');
  if (config.taskCostsDigest && digest(taskCosts) !== config.taskCostsDigest) throw new Error('Task-cost digest mismatch');
  if (digest(catalog) !== config.catalogDigest) throw new Error('BML catalog digest differs from the operator-approved snapshot');
  for (const [kind, entries] of [['instance', config.instances], ['candidate', config.candidates], ['policy', config.policies], ['profile', catalog.profiles]]) {
    if (new Set(entries.map(e => e.id)).size !== entries.length) throw new TypeError(`Duplicate ${kind} IDs`);
  }
  for (const i of config.instances) {
    const u = new URL(i.endpoint);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.search || u.hash)
      throw new TypeError('Endpoints must be explicit HTTP(S) URLs without inline credentials, query or fragment');
  }
  for (const c of config.candidates) {
    parseModelCard(c.card);
    if (!Number.isSafeInteger(c.card.execution.options?.maxTokens) || c.card.execution.options.maxTokens <= 0) throw new TypeError('Pi candidates require an explicit approved output allocation');
    if (['tools','tool_choice'].some(k => Object.hasOwn(c.card.execution.providerOptions ?? {}, k))) throw new TypeError('Pi owns current tool definitions and tool choice; cards cannot supply them');
    if (digest(c.card) !== c.cardDigest) throw new Error(`Execution card digest mismatch: ${c.id}`);
    const i = config.instances.find(i => i.id === c.card.execution.instance);
    if (!i || `@arcanai/plugin-${i.plugin}` !== c.card.execution.plugin) throw new Error(`Matching explicit plugin registration required: ${c.id}`);
    if (c.pricingId && !pricing.snapshots.some(p => p.id === c.pricingId && p.revision === c.pricingRevision)) throw new Error('Candidate pricing snapshot is unavailable');
  }
  for (const p of config.policies) {
    const rules = [...p.measurements, ...(p.costRules ?? [])];
    if (new Set(rules.map(r => r.id)).size !== rules.length) throw new TypeError(`Duplicate policy rule IDs: ${p.id}`);
    for (const pref of p.preferences) if (![...p.measurements, ...(p.costRules ?? [])].some(r => r.id === pref.measurement)) throw new TypeError('Preference refers to an unknown measurement');
    for (const rule of p.costRules ?? []) {
      const observations = taskCosts.filter(t => rule.taskCostIds.includes(t.id));
      if (new Set(observations.map(t => t.profileId)).size !== observations.length) throw new TypeError('Cost rule has ambiguous observations for one profile');
      if (new Set(observations.map(t => `${t.task.id}@${t.task.revision}:${t.task.scope}`)).size > 1) throw new TypeError('Cost rule cannot compare incompatible task contracts');
    }
    for (const r of p.measurements) {
      if (r.minimum !== undefined && r.maximum !== undefined && r.minimum > r.maximum) throw new TypeError('Inverted measurement constraint');
      if (ruleIsStudy(r)) {
        if (!r.studyId || !r.conditionDigest || !r.stratumId || r.dimension !== 'reliability' || !['/confidenceInterval/lower','/confidenceInterval/upper','/observedFraction'].includes(r.pointer)) throw new TypeError('Incomplete or unsupported reliability-study selector');
        continue;
      }
      if (!/^\/(evidence\/\d+\/(measurements\/\d+\/(metrics|providerTimings)|performance)|currentQualification\/(performanceByMachine|testCollections\/\d+\/qualification\/requiredRatios))\//.test(r.pointer))
        throw new TypeError(`Not a recorded BML measurement pointer: ${r.pointer}`);
    }
  }
  if (new Set(pricing.snapshots.map(p => `${p.id}@${p.revision}`)).size !== pricing.snapshots.length) throw new TypeError('Duplicate pricing snapshot IDs');
  if (new Set(taskCosts.map(p => p.id)).size !== taskCosts.length) throw new TypeError('Duplicate task cost IDs');
  for (const snapshot of pricing.snapshots) {
    for (const field of ['retrievedAt', 'effectiveFrom']) if (!Number.isFinite(Date.parse(snapshot.provenance[field]))) throw new TypeError('Invalid pricing provenance date');
    if (snapshot.provenance.effectiveUntil !== null && (!Number.isFinite(Date.parse(snapshot.provenance.effectiveUntil)) || Date.parse(snapshot.provenance.effectiveUntil) <= Date.parse(snapshot.provenance.effectiveFrom))) throw new TypeError('Invalid pricing effective interval');
    if (snapshot.kind === 'api' && !snapshot.apiRates || snapshot.kind === 'subscription' && !snapshot.subscription) throw new TypeError('Pricing kind requires its own rate contract');
  }
  for (const observation of taskCosts) {
    const profile = catalog.profiles.find(p => p.id === observation.profileId);
    if (!profile || observation.sources.some(source => !profile.evidence.some(e => e.artifact === source.artifact && e.artifactSha256 === source.sha256))) throw new Error('Task costs must reference exact BML profile evidence digests');
    for (const attempt of observation.attempts) {
      const snapshot = pricing.snapshots.find(p => p.id === attempt.estimatedCost.pricingId && p.revision === attempt.estimatedCost.pricingRevision);
      if (attempt.estimatedCost.amount !== null) {
        if (!snapshot || snapshot.revision !== attempt.estimatedCost.pricingRevision || digest(snapshot) !== attempt.estimatedCost.pricingDigest) throw new Error('Task estimate pricing binding mismatch');
      }
      if (snapshot && attempt.estimatedCost.currency !== snapshot.currency) throw new TypeError(`Task estimate currency differs from pricing snapshot: ${observation.id}/${attempt.id}`);
    }
  }
  return { config, catalog, pricing, taskCosts };
}
export async function loadConfiguration(path) {
  const config = JSON.parse(await readFile(path, 'utf8'));
  const catalog = JSON.parse(await readFile(resolve(dirname(path), config.catalogPath), 'utf8'));
  const pricing = config.pricingPath ? JSON.parse(await readFile(resolve(dirname(path), config.pricingPath), 'utf8')) : undefined;
  const taskCosts = config.taskCostsPath ? JSON.parse(await readFile(resolve(dirname(path), config.taskCostsPath), 'utf8')) : undefined;
  if (!!config.pricingPath !== !!config.pricingDigest || !!config.taskCostsPath !== !!config.taskCostsDigest) throw new Error('External cost data requires both a path and an approved digest');
  return validateConfiguration(config, catalog, pricing, taskCosts);
}
