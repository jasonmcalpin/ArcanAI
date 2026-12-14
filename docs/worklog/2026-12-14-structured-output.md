# WP4 structured-output dependency — implementation and verification

This ArcanAI change is complete as the execution-layer prerequisite. The entire
cross-repository WP4 remains incomplete until the targeted BML comparison uses an
approved merged SDK revision. Final PRs are not automatically merged.

## Review findings and scope

Merged baselines: ArcanAI `043b3fb2922738b61dcb5931ff02047720b37bfe`, BML
`22e5faa9cd5ed9d197cbb3675d4b66a983156cfd`. Shared engineering guidance
`19ae350d03cc05d652e96f2e743cf9c53b849589`, repository AGENTS.md and applicable
requirements, architecture, refactoring, regression and verification skills were
reviewed. BML PR39's raw results/report supply representative formatting failures;
no model-quality scores are reinterpreted in this SDK change.

Existing and verified: explicit plugin registration, five integrations, bounded
streaming, reasoning/tool protocols, context inspection, cancellation/recovery and
provider-native format forwarding. Existing but insufficiently verified: format
serialization did not prove native enforcement or local validity. Required missing
contracts: a portable request, schema validation, capability negotiation, explicit
refusals/incomplete output, validated-value gating and meaningful conformance
assertions. Owning component is ArcanAI, not BML. No Taro or routing requirement.

The existing single generation lifecycle remains coherent. A cohesive
`src/structured-output` module owns finite declarative schema/policy loading and
local assessment. Plugins own native wire formats and protocol termination/refusal
normalization. New domain/schema instances require data changes, not engine cases.
There is no arbitrary expression language or duplicate inference/scoring engine.
Existing raw provider options remain a maintained broader protocol API, not an
obsolete shadow dispatcher. Conflicting format authorities are rejected.

## Changed contracts

See [STRUCTURED-OUTPUT.md](../STRUCTURED-OUTPUT.md) for the request/result, portable
subset, provider mappings and limitations. Card schema 1.1 is required for stored
structured defaults so older SDKs reject them instead of dropping a required native
constraint. Existing 1.0 cards and raw native options remain compatible. Per-request
structured settings are explicit; no automatic downgrade, retry, provider/model
substitution, prompt mutation, JSON repair, tool execution or authorization grant.

Execution success and structured validity are separate. Parsed `value` is available
only for verified completed JSON satisfying local validation. Provider-native
constraint requests are labeled `provider-requested`, not independent enforcement
attestation. Incomplete/refused/tool-call/unknown-completion/execution-error states
retain text, usage and error evidence without releasing a validated value. Reasoning
stays separate and token splits are not inferred. Local validation has separate
measured overhead; provider completion and total request latency remain distinct.

Pinned Ajv is a runtime dependency. Dynamic validation requires applicable host
JavaScript code-generation permission; initialization is lazy, so ordinary text
imports do not compile schemas. Missing permission fails visibly for structured
requests. Bounds limit schema/output complexity, errors and schema-cache retention.
No new credential, paid service, automatic probing, residency manager or persistent
server is required. Native model/runtime support is explicitly supplied evidence;
unknown capabilities fail before dispatch. Local runtime start/stop stays host-owned.

## Executed evidence

- `npm test`: 128 tests passed, including builds, public imports, eight new core
  structured-contract tests and provider regressions. Existing stream, cancellation,
  partial evidence, limits and subsequent-generation coverage remains passing.
- Shared provider conformance v2: compatible 42 passed / 5 unsupported / 3 not
  evaluated; Responses 42 passed / 8 unsupported; Messages 41 passed / 9 unsupported;
  Ollama 41 passed / 8 unsupported / 1 not applicable; Transformers.js 10 passed /
  24 unsupported / 5 not evaluated / 11 not applicable. No failed/blocked check.
  [Controlled reports](../verification/structured-output/fixtures) are protocol
  fixture evidence, not hosted live verification.
- [Live Mini report](../verification/structured-output/live-mini.json) at source
  `98ce7e2979e8b1f3d1860a33c87d38fbea22463e`: native-schema and native-JSON requests
  completed and validated on installed llama.cpp/Qwen4. A random value supplied
  only inside the schema, against a contradictory plain-text prompt, appeared in
  the constrained output. This verifies the tested native schema path; it does not
  establish every schema feature or model-quality capability.
- The prompted live control returned fenced JSON, classified `invalid-json` by the
  SDK's strict contract. This is retained as model behavior, not fabricated into a
  conformance failure or repaired output. BML's existing scorer permits one fence;
  targeted comparison must preserve that independent scoring contract.
- [Operations and restoration](../verification/structured-output/operations-mini.json):
  experimental deployment stopped, selected-profile bytes restored, production
  process arguments/PIDs unchanged. Existing launcher resource guards were reused.
- Initial live probe failed before inference due to a probe-script inspection
  argument error. Its [operation record](../verification/structured-output/operations-mini-inspection-error.json)
  and log remain. The invocation was corrected; no provider defect or model failure
  is attributed. Package checks also caught a built-in self-import resolution issue;
  retaining the existing distribution bridge fixed it. Neither was bypassed.
- `git diff --check` passed. No BML historical cards, raw results or scores changed.

## Remaining integration gate and limits

The BML pin currently references an older approved SDK. It must not point to an
unmerged branch. An approved merge of this dependency is needed before the BML
upgrade and native-schema comparison. The final BML/reporting PRs must stay open
for review. No claim is made that WP4's comparison is already complete.

Planned targeted selection: Qwen4 nonthinking, six existing PR39 cases — extraction
as a positive control; conflict, scoped authority and combined proposal as format
cases; extension and approval-aware adaptation as substantive controls. Two
conditions use identical prompts/scorers and 2048 output / 8192 context: prompted
JSON versus native schema. Schemas contain public shapes only, with no forced
correct values, admitted-source enums or oracle-derived constants. This is twelve
case observations / sixteen generations, not the original 64-case campaign.

Hosted providers were verified with controlled protocols only; no new credentials
or paid requests were used. Browser CSP and hardware/model combinations beyond
recorded evidence remain unverified. The portable dialect is bounded; unsupported
provider constraints fail, and native request acceptance is not a universal
schema-enforcement guarantee. Semantics, confidence intervals and consumer authority
remain outside this SDK contract. WP5 has not started.


## Approved dependency merge and completed targeted follow-up

The integration-gate description above records the original SDK PR boundary.
It is superseded operationally by the approved PR30 merge
`1f8023b2d701567dedc5a878de241c9b890f6ce8`, after final-head CI on `f5b6dd5`
and passing post-merge CI run 49205947127. Original SDK raw evidence is unchanged.

[BML PR40](https://github.com/jasonmcalpin/browser-model-lab/pull/40) pins the
merged dependency and completed the frozen two-condition comparison: twelve case
observations and sixteen generations, with shape validity 3/8 to 8/8 and full
semantic passes 1/6 to 3/6. Incorrect provenance/proposals and approval updates
remain possible in valid JSON. All results are discovery-only; authorization is
unchanged. See the authoritative [WP4 roadmap outcome](../DEVELOPMENT-ROADMAP.md#4-structured-output-interoperability)
for comparative, verification, preservation and operational evidence links.
BML and this roadmap PR remain unmerged for review. WP5 has not begun.

The first BML clean-install CI failed because TypeScript omitted imported JSON
when the dependency prepared below a `node_modules` path. This was reproduced;
BML's CI store location was corrected without SDK changes. A fresh external-store
installation has byte-identical runtime assets to the evaluated package. BML
final-head CI run 49208989087 passed. Roadmap verification also ran `npm test`
(128 passed) and checked unchanged WP1–3/WP5–8 sections and retained worklog history.
