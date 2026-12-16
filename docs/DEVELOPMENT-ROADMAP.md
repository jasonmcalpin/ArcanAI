# ArcanAI and Browser Model Lab development roadmap

This is the authoritative cross-repository roadmap. ArcanAI owns execution and
provider interoperability; BML owns model evaluation, evidence and qualification.
Consumers own authorization, routing, orchestration and domain decisions. Other
repositories should link here rather than maintain another copy. Repository
status is based on merged ArcanAI `7e24075` and BML `6746b41`, plus the reviewed
implementation boundaries linked below. These are implementation findings, not
universal runtime qualifications. All prior roadmap sections and main-branch
security/registration boundaries are retained.

| Order | Work package | Owner | Status | Dependency |
| --- | --- | --- | --- | --- |
| 1 | Provider conformance and capability discovery | ArcanAI | Merged and verified (PR27) | Existing provider/card contracts |
| 2 | Model comparison and capability dashboard | BML | Merged and verified (BML PR38; ArcanAI PR28) | Existing immutable catalog and identity contracts; WP1 metadata where useful |
| 3 | Knowledge curation gauntlet | BML | Merged and verified (BML PR39; ArcanAI PR29) | Test inventory, generators and deterministic scorer contracts |
| 4 | Structured output interoperability | ArcanAI + BML | Merged and verified (ArcanAI PR30/31; BML PR40) | WP1 capability provenance and conformance baseline |
| 5 | Statistical reliability | BML | Merged and verified (BML PR41; ArcanAI PR32) | Versioned fixture populations and evidence identity |
| 6 | Provider ecosystem expansion | ArcanAI | Merged and verified (PR33) | WP1 conformance; demonstrated consumer requirements |
| 7 | Software engineering and agent execution gauntlets | BML | Merged and verified (BML PR42; ArcanAI PR34) | Test cards, controlled tools and evidence lifecycle |
| 8 | Evidence-informed selection: public Pi integration | Separate Pi integration package, with public ArcanAI/BML interfaces | Merged and verified (ArcanAI PR35; BML PR43) | Merged WPs1–7; consumer-specific review |
| 9 | Public SDK packaging, publication and adoption | ArcanAI + independent Pi package | Release preparation complete (PR36); publication explicitly deferred | Merged WP8; license authorization, registry ownership and explicit publication approval |
| 10 | Model security assessment and adversarial testing | BML assessment + host/SDK boundary owners | Proposed; not implemented | Defined threat model, bounded fixtures and authorization |
| 11 | OpenCode integration | Separate consumer integration | Proposed; not implemented | Supported public consumer contracts; WP9 distribution |
| 12 | Continue integration | Separate consumer integration | Proposed; not implemented | Supported public consumer contracts; WP9 distribution |
| 13 | Pricing catalog discovery and maintenance | BML evidence/data + authorized collectors | Proposed; not implemented | WP8 cost contracts; approved sources, freshness and provenance |

## 1. Provider conformance and capability discovery

**Objective:** make provider integration behavior discoverable and verifiable
without conflating adapter support with demonstrated model quality.

**Existing:** five explicitly registered plugins, v1.0 execution cards, one shared
execution lifecycle, native call arrays, reasoning streams, bounded evidence,
usage/timing contracts, llama.cpp inspection/exact prepared-token helpers, host
ceilings, supervision, provider fixture tests and public package subpaths. BML
PR32/34 already corrected receipt histories, multi-call execution, reasoning
telemetry, context accounting and partial evaluation evidence. Those capabilities
are retained, not rebuilt.

**Changes:** optional plugin descriptors; scoped model/runtime capability evidence;
read-only effective discovery and required-feature validation; shared public
capability-aware conformance runner and inspectable reports; bounded protocol
corrections; plugin authoring example and consumer verification. See the
[inventory](PROVIDER-INVENTORY.md), [authoring contract](PLUGIN-AUTHORING.md) and
[engineering report](worklog/2026-12-13-provider-conformance.md).

**Acceptance and verification:** applicable contract and protocol tests pass;
unknown/unsupported/verified claims remain distinct; required features and known
limits fail before dispatch; cancellation releases owned streaming resources and
permits subsequent execution; declared features are not model qualifications;
public imports/builds and focused BML compatibility pass; live evidence is
separate and opt-in. No required credentials, paid calls, automatic retries or
service/routing changes. No unrelated consumer upgrade.

**PR/status:** [ArcanAI PR #27](https://github.com/jasonmcalpin/ArcanAI/pull/27)
merged as `1130b6ea1a6306a88e022657c9477c7015a22718`. Its
[post-merge CI run](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49178624551)
passed. Executed contract evidence is recorded in the engineering report. No BML
dependency change was needed for compatibility verification.

**Limitations:** hosted live access, Mac CPU/WebGPU hardware acceptance, opaque
reasoning continuation, canonical structured-output enforcement, automatic runtime
probing and centralized residency management remain outside this delivery. See
report for finer provider-specific limits.

## 2. Model comparison and capability dashboard

**Objective:** interactive responsibility-based exploration of existing evidence.
**Existing:** BML model-card UI, result presentation, raw evidence, generated
versioned capability catalog and declarative test inventory. A new dashboard must
reuse these authorities rather than create a second evidence store.

**Delivered changes:** lazy read-only model comparison view in the existing BML
application, using the authoritative catalog and schema. Search/filter by
model/runtime configuration, quantization, protocol, hardware, responsibility,
category/difficulty, budget/context/input target, reasoning mode, purpose and
historical/current evidence. Compare up to four recorded observations with explicit
incompatibility warnings and inspect qualifications, provenance, failures, partial
results and source-native metrics. Import/export uses the same catalog format;
imports are bounded and visibly unverified. Default evaluation and Test Builder
remain available independently.

Catalog generator v9 adds only presentation projections of recorded measurements,
source digests, completion/failures, immutable test metadata and recorded score
scales. No new scores, qualification rules, evidence store, provider parser or
runtime policy. All 230 profile identities and current qualifications, declarations,
active scorers and 283 historical raw artifacts remain unchanged. No benchmark
campaign rerun, inference request, ArcanAI dependency upgrade or service/routing
change was required.

**Acceptance and executed verification:** operators can inspect the evidence behind
comparisons and filter incompatible conditions; no aggregate rank substitutes for
responsibility evidence. Passed 69 Node tests, 199 Vitest tests, typecheck, build,
test-definition/documentation freshness, exact catalog reproduction and preservation
replay. Twenty-one production-browser checks passed in Chromium on the Mini,
including desktop/mobile layout, keyboard focus, source links, historical/budget
conditions, imports, error recovery and absence of inference/model/provider
requests. Catalog freshness is now a CI check. See the
[passing BML CI run](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49183624279)
on PR38 head `9981221`, the
[BML engineering report](https://github.com/jasonmcalpin/browser-model-lab/blob/9981221edce5fea8567db0b96c51ac66d87d04a2/docs/worklog/2026-12-13-capability-dashboard.md)
and [machine-readable proof and screenshots](https://github.com/jasonmcalpin/browser-model-lab/tree/9981221edce5fea8567db0b96c51ac66d87d04a2/docs/benchmarks/verification/capability-dashboard-2026-12-13).

**Dependencies and status:** existing catalog schema, immutable raw evidence and
historical identity contracts. [BML PR38](https://github.com/jasonmcalpin/browser-model-lab/pull/38)
merged as `e1c1cae104e6fd2ecd188dd3a85d49fba9c7efae`;
[post-merge verification](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49191788767)
passed. [ArcanAI PR28](https://github.com/jasonmcalpin/ArcanAI/pull/28) is merged
as `a6706e9068e646c0ab80683a573ca9ab0dfb04a7`, retaining the intervening
main-branch `.gitignore` change; its
[post-merge CI](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49191818994)
passed. Both prerequisites were already merged when WP3 began; no destructive
branch reset or conflict replacement was needed. No ArcanAI execution or
dependency-integration PR is required.

**Remaining limitations:** the catalog has no linked process RAM, thermal or SSD
consumption telemetry; these are unavailable, distinct from declared host capacity
and cache storage. Sparse trials, legacy metadata/methodology gaps and observed-only
deployment identity limit comparability. The approximately 8.1 MiB catalog is one
lazy static snapshot, not a live availability probe; raw links need repository
access. Chromium and keyboard workflow verification do not establish cross-browser
or complete accessibility conformance. No statistical confidence or downstream
autonomous responsibility is inferred.

**Follow-up:** WP3 knowledge curation is recorded below. No later work package
was implemented as part of WP2.

## 3. Knowledge curation gauntlet

**Objective:** consumer-independent knowledge extraction/curation evidence.
**Existing:** advanced reasoning knowledge synthesis and epistemic categories,
record/claim/revision/evidence fixtures, test cards, finite generators, graph and
supported-claim validators, discovery and qualification separation. Existing tests
already cover parts of this destination.

**Delivered changes:** sixteen declarative revision-1 conversation cards (twelve
reference and four distinct held-out), one reusable gauntlet and four Mini plans.
Coverage includes atomic extraction, concept grouping without supplied names,
duplicate/extension decisions, directed relationships, conflicts, supersession,
uncertainty, evidence-preserving merges, source isolation and two three-stage
adaptive updates. The collection uses the existing `tests` suite, JSON-field/set/
evidence rules, partial credit, critical failures and history executor. No new
engine branch, scorer primitive, provider integration, schema, generator, runtime
profile, model card or Taro dependency was required. Report/replay scripts project
recorded fields or invoke the existing scorer; they are not a second score system.

**Definition/execution review:** latest shared engineering guidance
`19ae350d03cc05d652e96f2e743cf9c53b849589` was consulted, including updated
independently editable definition ownership. This was a definition gap rather than
a missing execution capability. Existing synthesis/epistemic tests remain intact.
Cards, oracle examples, gauntlet and selected conditions were committed before
inference; no post-score tuning, threshold changes or targeted reference additions.
New cards are independently discoverable/selected through existing folder and
Test Builder import conventions. Unsupported executable primitives remain rejected.

**Acceptance and executed verification:** all four planned discovery jobs completed:
64 scored case observations and 80 generations under common 2048 output / 8192
context. Complete passes were Qwen3-4B 4/16, Qwen3-8B 5/16, Qwen4 nonthinking 8/16
and Qwen4 thinking 12/16. No infrastructure/resource failure, cancellation,
unsupported case or token-limit termination occurred. All results remain
`discovery-only`; no model establishes complete curation qualification or execution
authority. Thinking incurred about 2.77 times nonthinking evaluation wall time;
much of its improvement involved output-format compliance, with remaining
provenance and approval-update errors.

Passed 87 Node and 199 Vitest tests, typecheck, build, generated-definition/docs
freshness, exact immutable-answer scorer replay, all 80 model-visible/native
histories, input/output context accounting, frozen digest checks, catalog byte
reproduction and report reproducibility. All 617 historical run-directory files
(including 283 raw JSON artifacts) and prior 230 profile qualifications are
unchanged; four separate discovery profiles are added. Temporary operational files
were restored byte for byte, experimental services stopped, and production process
arguments and HTTP-200 health preserved. No ArcanAI dependency upgrade was needed.

**PR/status:** [BML PR39](https://github.com/jasonmcalpin/browser-model-lab/pull/39)
merged as `22e5faa9cd5ed9d197cbb3675d4b66a983156cfd`;
[post-merge verification](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49199269472)
passed. ArcanAI PR29 merged as `043b3fb2922738b61dcb5931ff02047720b37bfe`
with [passing post-merge CI](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49199274493). See the [comparative/engineering report](https://github.com/jasonmcalpin/browser-model-lab/blob/ca8f576a37767203b15f8e8051e0d1ccb7c8685a/docs/benchmarks/knowledge-curation-mini-2026-12-14.md),
[generated per-case observations](https://github.com/jasonmcalpin/browser-model-lab/blob/ca8f576a37767203b15f8e8051e0d1ccb7c8685a/docs/benchmarks/knowledge-curation-mini-2026-12-14.generated.md)
and [operational/replay/preservation proof](https://github.com/jasonmcalpin/browser-model-lab/tree/ca8f576a37767203b15f8e8051e0d1ccb7c8685a/docs/benchmarks/verification/knowledge-curation-mini-2026-12-14).
These WP3 implementation and roadmap PRs are now merged.

**Remaining limitations:** concept-label quality, arbitrary overlapping/open-world
ontologies and unsolicited-claim correctness are unmeasured. JSON-only conformance
can mask otherwise correct values; the report separates those cases from semantic
failures without weakening scores. One trial and four fixed held-out scenarios do
not establish statistical reliability. Inputs are short supplied-record tasks, not
long-context or retrieval qualification. Reasoning streams are observed, but
reliable reasoning/visible token splits are unavailable. Shared/cache page charging,
zram swap and global GPU/SSD activity limit exclusive resource attribution.
All models fail the held-out approval-update trajectory. No autonomous curation,
consumer routing or broad supervisory authority is demonstrated.

**Follow-up:** WP4 structured output interoperability is recorded below. No later
work package was implemented as part of WP3.

## 4. Structured output interoperability

**Objective:** consistent execution contracts for native schema constraints, JSON
modes and explicitly authorized prompting, with validated output distinguished.
**Existing:** compatible `response_format`, Responses `text.format`, Ollama
`format`, plugin-owned option validation and prompted structured answers in BML.
WP1 verifies forwarding and baseline metadata only; a fixture response is not proof
that a runtime enforced a schema.

**Implemented SDK contracts:** explicit prompted-JSON, native-JSON and native-schema
requests; model/runtime capability negotiation; bounded portable schema definitions
and local validation; preserved raw text and separate validated values; refusal and
incomplete output normalization; execution-card 1.1 defaults; no automatic fallback,
repair, retries, prompt mutation, routing or tool authorization. Plugins own native
serialization. Existing 1.0/raw-provider contracts remain compatible, with conflicting
format settings rejected. See [contracts](STRUCTURED-OUTPUT.md) and the
[engineering report](worklog/2026-12-14-structured-output.md).

**Executed verification:** 128 tests/builds/public exports; shared conformance v2
with no failed/blocked protocol checks; opt-in installed llama.cpp/Qwen4 native JSON
and schema requests, including a schema-only random nonce against a contradictory
prompt. Prompted fenced JSON remains an observed format limitation, not repaired
output. Source snapshots, partial/usage/timing evidence and restoration are retained.
Hosted protocols are simulated, not paid/live verified. The initial probe invocation
error is retained and corrected; no model/provider failure is invented.

**Dependency/status:** [ArcanAI PR30](https://github.com/jasonmcalpin/ArcanAI/pull/30)
merged with explicit approval as `1f8023b2d701567dedc5a878de241c9b890f6ce8`.
[Final-head CI](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49204981347)
passed on `f5b6dd560151d81c2952d64c3f7436c8fd8369aa` before merging;
[post-merge CI](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49205947127)
passed on the exact merge. [BML PR40](https://github.com/jasonmcalpin/browser-model-lab/pull/40)
pins that approved revision and merged with approval as
`1030672d1c2629ccc3321b605fc3ac9dcb125d59` before WP5 began;
[post-merge verification](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49213217994)
passed. The [ArcanAI PR31 roadmap outcome](https://github.com/jasonmcalpin/ArcanAI/pull/31)
then merged as `60a9b213002eb7be9c1e4fb37e3e365743bd9b97`, with
[passing post-merge CI](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49213233447).
Both prerequisite merges preceded WP5 implementation. Original WP4 raw evidence,
semantic scoring, SDK pin and authorization boundaries remain preserved.

**BML integration:** declarative plan-selected mode and public per-test shape
schemas; public SDK capability negotiation/serialization/assessment; immutable
requests and original text; separate assessment timing; explicit unsupported
browser/Node-local structured selections; authoritative catalog v10 and dashboard
output-contract comparisons. No provider parser, semantic scorer, test card,
qualification policy, fallback, second evidence store or consumer authorization
was introduced. Existing ordinary browser and Node execution remain available.

**Targeted comparison completed:** six existing PR39 revision-1 cases on Qwen4
nonthinking, prompted JSON versus native schema, same semantic scorers, initial
prompts and 2048 output / 8192 context. Extraction is a positive control;
conflict/authority/proposal cover formatting; extension/approval adaptation retain
substantive controls. Selection and public shape schemas were frozen before new
scores. Schemas admit both correct and deliberately wrong semantic answers: no
forced facts, source-ID allowlists or oracle constants.

Both jobs completed: twelve scored case observations, sixteen generations; no
failed/partial/unsupported/cancelled jobs, resource guard trips or token-limit
termination. Strict shape-valid generations increased **3/8 to 8/8** and full
semantic passes **1/6 to 3/6**. Native proposal earned 7/9 but remained incomplete;
extension/provenance and approval-aware state updates still failed. All evidence
remains discovery-only. Native requests are `provider-requested`, not universally
attested enforcement. Shape validity does not establish semantic truth, grounding,
correct approval, tool grants or authority. BML's single-fence JSON acceptance and
SDK strict JSON remain distinct, unchanged observations.

Native/prompted generated totals were 332/1095 tokens and evaluation wall times
74.25/138.81 seconds. Shorter output explains much of the difference; one ordered,
cache-reusing pair does not establish statistical performance superiority. Exact
prepared inputs were 161–377 tokens; every request fits context plus reservation.
Preflight, provider prompt/decode, SDK validation and request-inclusive timing are
separate; reliable reasoning/visible token splits remain unavailable. Peak sampled
RSS was 19.40/19.22 GiB, CPU 75.0/80.5 C and GPU 62/63 C. Swap and global resource
contention are recorded, not assumed absent. Experimental services stopped;
launcher/profile files restored byte for byte; production PIDs/arguments and
HTTP-200 health preserved. No routing or production setting changed.

**BML verification:** 95 Node tests, 203 Vitest tests, typecheck, build, definition/
documentation freshness, both effective previews, 25 real-browser checks, exact
answer/scorer/history replay, frozen digests, catalog and report byte reproduction.
All 629 historical run files (287 raw JSON), 234 previous profile identities,
conditions and qualifications, active scorers and supplemental model declarations
are preserved. Two distinct discovery condition profiles are added. [Final-head BML CI](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49208989087)
passed on `2b9466a458d572a5696137b2b77c15a7168f7b53`, including the installed
SDK public import, tests, typecheck, build and Vite smoke. The complete
PR39 campaign was not repeated. Initial BML CI exposed TypeScript's JSON-asset
emission defect when git dependencies prepare below a `node_modules` path. The
same SDK source reproduces that omission there and succeeds in a fresh external
store; evaluated and fresh-install runtime assets are byte-identical. BML CI now
uses a runner-temp store outside that path and smoke-imports the installed public
SDK. No SDK behavior, approved pin, semantic scorer or raw result changed. See the
[comparative/engineering report](https://github.com/jasonmcalpin/browser-model-lab/blob/2b9466a458d572a5696137b2b77c15a7168f7b53/docs/benchmarks/structured-output-mini-2026-12-14.md),
[generated observations](https://github.com/jasonmcalpin/browser-model-lab/blob/2b9466a458d572a5696137b2b77c15a7168f7b53/docs/benchmarks/structured-output-mini-2026-12-14.generated.md)
and [raw, operational, browser and replay evidence](https://github.com/jasonmcalpin/browser-model-lab/tree/2b9466a458d572a5696137b2b77c15a7168f7b53/docs/benchmarks/verification/structured-output-mini-2026-12-14).

**Remaining limits:** bounded schema dialect; model/runtime support remains scoped
and unknown where unverified; no universal native-enforcement attestation; dynamic
validation needs applicable host code-generation permission; incomplete/refused or
invalid output never supplies a validated value. Local validation is not factual
truth or authorization. This BML campaign live verifies only Qwen4 nonthinking on
the recorded local llama.cpp deployment. Hosted parity, browser-native enforcement,
statistical reliability, full curation and autonomous competence remain unqualified.
Observed metadata and matched argv do not attest model weights or deployment identity.
WP5 statistical reliability follows below. No later work package was implemented
as part of WP4.

## 5. Statistical reliability

**Objective:** evidence beyond isolated successful examples, with repeated execution
consistency distinguished from generalization across sampled fixture instances.
BML owns population/test definitions, study selection, deterministic scoring,
evidence and statistics. ArcanAI continues owning model execution and protocols;
consumers retain authorization and routing. No provider SDK change is needed.

**Existing capabilities confirmed:** deterministic/sampled per-card trial policy,
seeded finite reasoning generators, independently checked oracle witnesses,
declarative cards and plans, durable journals/partial evidence, exact prepared-input
accounting, output-mode contracts, runtime guards and authoritative catalog. These
are reused rather than replaced. A repeated fixture is not an independent new
problem, and distinct cosmetic identifiers do not establish structural diversity.

**Implemented changes:** explicit plan job/repetition identity in raw evidence;
reviewed materialization of finite scheduling populations with structural
deduplication, recorded seed frames, frozen uniform sampling without replacement
and ordinary test-card snapshots; schema-validated study selections; exact
finite-population interval inversion; descriptive execution consistency and score
projections in the existing capability catalog. Finite reasoning requests also
carry the existing SDK output contract through preflight and generation. Semantic
scorers, prompts, task constraints, model trial policy and qualifications remain
unchanged. A shared raw-artifact loader was extracted at its existing boundary;
there is no second evidence store, scorer, provider parser or evaluation engine.

**Statistical contract:** primary full-case outcomes are measured once per sampled
fixture under one pinned condition. Repeated executions remain separately linked
and never increase fixture sample size. Simple random sampling without replacement
uses exact equal-tail hypergeometric marginal intervals over the declared finite
frame, conditional on fixed binary potential outcomes. Small samples remain wide.
Incomplete primary samples suppress intervals; repeated binary disagreement also
suppresses them rather than inventing a stable-outcome assumption. No binomial
independence, effective sample size, missing-at-random rule, sequential stopping,
simultaneous coverage or broad generalization is fabricated. Per-case score and
critical failures remain original evidence, separate from schema conformance and
authorization. No new model qualification is inferred.

**Prespecified representative campaign:** two scheduling strata (existing Levels 2
and 3), with frames of 16 and 57 distinct structures from 128 declared seeds each.
Four fixtures per stratum were uniformly sampled and frozen before inference.
Five model/runtime/mode/budget conditions reuse the same eight fixtures: Qwen3-8B
prompted JSON at 1024 output; Qwen4 nonthinking prompted/native at 1024; Qwen4
thinking native at 1024 and 2048. Context is 8192 throughout; Qwen4 uses fixed eight-
layer Vulkan offload. The first four conditions add two repeats of a prespecified
sampled Level 2 fixture. Thirteen jobs and 48 generations are planned, with only
eight distinct sampled fixtures. This avoids a full Cartesian product or unrelated
benchmark reruns. The higher-budget point is prespecified, not added after scores.

**Acceptance/verification:** frozen source and fixture identity, seeded reproduction,
independent oracle validity, alternative answer acceptance, invalid answer rejection,
exact interval reference calculations/coverage, missing/duplicate/conflicting
observations, repetition identity, context/budget/condition separation, scorer
replay, historical immutability, catalog reproducibility and operational restoration.
The implementation boundary passed 99 Node and 208 Vitest tests, typecheck, build,
definition freshness and all five previews before inference. Final verification
passed 103 Node and 209 Vitest tests, typecheck/build, population/campaign freshness,
25 real-browser checks, all-answer scorer/request replay, exact catalog/report
reproduction and an independent exact-rational check of every possible success
count at the actual frame/sample sizes. Missing scores, cancelled request evidence,
unknown/stochastic sampling controls, duplicate publications and unsafe output
references have positive/negative coverage. Post-run authoring/projection fixes
are recorded separately; no executed fixture, plan, runtime, prompt, output schema
or semantic score changed.

**Completed representative outcomes:** all thirteen jobs and 48 generations
completed without runtime, resource, adapter, harness, cancellation or unsupported-
condition failures. Full primary passes were Qwen3-8B prompted 0/8; Qwen4 prompted
0/8; native nonthinking 1/8; native thinking at 1024 tokens 2/8; native thinking at
2048 tokens 8/8. The 2048 result still has exact 95% finite-frame intervals of
50–100% at Level 2 and about 42–100% at Level 3, conditional on fixed binary
potential outcomes. Numerical determinism remains unverified. These marginal
intervals are not simultaneous coverage, broad task reliability or model rankings.

The repeated fixture failed identically in all three executions in each of the
first four conditions (0/3 each), demonstrating narrow repeatable failure rather
than twelve new fixtures. The 2048 condition has no additional repeated-execution
evidence. Thinking at 1024 reached its output cap in six primary cases and both
extra repeats; reasoning events remained separate from visible output. The 2048
condition completed all eight without token-limit termination, consuming at most
1234 aggregate generated tokens. This establishes a tested successful allocation,
not an inferred universal minimum or monotonic budget guarantee. Reliable
reasoning/visible token splits remain unavailable.

Native nonthinking improved shape compliance and one semantic outcome but still
violated constraints in seven primary cases. Qwen3 returned valid JSON yet failed
all sampled schedules. Schema conformance, semantic correctness, uncertainty and
authorization remain distinct. No model gains qualification or execution authority.
For the same eight primary fixtures, 2048-token thinking took 828.87 seconds versus
162.01 for native nonthinking (about 5.1 times), and 750.40 for 1024-token thinking.
Condition totals including extra repeats are not compared as equivalent workloads.

All 635 historical run files (289 raw JSON), all 236 entire previous profile
objects and active scorers remain unchanged. Nine distinct discovery profiles
are added to the same authoritative catalog. Temporary operational files restored
byte for byte; original production PIDs, arguments and health preserved;
experimental services stopped. No guard fired. Shared hardware/cache contention,
sampling limits and lack of continuous production latency profiling remain
explicit. No model/runtime reinstall, routing change or SDK upgrade was required.

**PR/status:** [BML PR41](https://github.com/jasonmcalpin/browser-model-lab/pull/41)
contains the implemented infrastructure, completed representative campaign,
documentation and verification. It is merged as `a04f256`; the WP5 roadmap
outcome (ArcanAI PR32) is merged as `e80e1f9`. BML PR21 subsequently merged as
`16fd144` without repeating WP5 work.
[Post-merge BML verification](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49298257780)
and [ArcanAI verification](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49298300337) passed.
[Final-head BML verification](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49221869284)
passed on `ab298aee08ef17b2ebfbf67c28f57614ac1e59d7`, including the installed
SDK import, population/campaign reproduction, catalog freshness, tests, typecheck,
build and Vite smoke. See the
[comparative/engineering report](https://github.com/jasonmcalpin/browser-model-lab/blob/ab298aee08ef17b2ebfbf67c28f57614ac1e59d7/docs/benchmarks/statistical-reliability-mini-2026-12-14.md),
[generated per-fixture observations](https://github.com/jasonmcalpin/browser-model-lab/blob/ab298aee08ef17b2ebfbf67c28f57614ac1e59d7/docs/benchmarks/statistical-reliability-mini-2026-12-14.generated.md)
and [raw, operational, statistical and preservation evidence](https://github.com/jasonmcalpin/browser-model-lab/tree/ab298aee08ef17b2ebfbf67c28f57614ac1e59d7/docs/benchmarks/verification/statistical-reliability-mini-2026-12-14).

**Remaining limitations:** only finite scheduling frames with shared topology and
four sampled units per difficulty. Other capabilities, long contexts, hosted/
browser live providers and stochastic nested-trial inference remain unmeasured.
Ordinary browser/Node/external compatibility is retained and tested; no new
browser-native schema inference or statistical dashboard charts are claimed.
Registered studies provide descriptive repeats and conditional finite-frame
estimates, not arbitrary-population or application-level reliability guarantees.
WP6 delivery is recorded below; WP5 implementation and evaluations were not repeated. No later package was implemented.

## 6. Provider ecosystem expansion

**Objective:** extend only where consumer requirements and protocol evidence justify
it. **Existing:** Ollama, embedded Transformers.js, generic compatible Chat
Completions, direct Responses and Anthropic Messages. llama.cpp and LM Studio are
endpoint candidates for the compatible plugin, not automatically new plugins.

**Changes:** review Ollama, llama.cpp, LM Studio, Transformers.js, WebLLM, OpenAI,
Anthropic, Gemini, OpenRouter and Bedrock against actual support; add integrations
only for missing contracts. Explicitly review Gemini/hosted reasoning continuation,
credentials, browser exposure and lifecycle differences. **Acceptance:** each added
path has scoped capabilities, registration, configuration and conformance evidence;
no duplicate parser or inferred universal compatibility. **Verification:** common
suite, protocol-specific regressions, opt-in live checks and public package tests.
**Dependencies:** WP1; WP4 where structured-output guarantees are required.
**PRs/status:** [ArcanAI PR33](https://github.com/jasonmcalpin/ArcanAI/pull/33)
merged as `eb72f913a91f71f34afebc4ca33e48db53538e4b`. Final-head CI and [post-merge CI](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49425066077) passed before WP7 implementation. See [provider ecosystem inventory](PROVIDER-ECOSYSTEM.md)
and [engineering report](worklog/2026-12-14-provider-ecosystem.md).

**Outcome:** reviewed all ten candidates; retained the five existing plugins;
added a sixth scoped Gemini GenerateContent text plugin with explicit rejection
of assistant/tool replay; normalized hosted-compatible reasoning text and rejected
unpreservable opaque continuation details. Shared execution, negotiation, schemas,
conformance and BML scoring remain authoritative. No consumer pins changed.

**Executed verification:** 153 SDK tests and package builds; six shared conformance
reports (207 applicable checks passed, no failures/blocked checks), byte-identical
report reproduction, public exports/pack contents, 21 focused BML compatibility
tests and a browser production bundle against candidate aliases. Three final-source
Mini requests verified generation, cancellation and subsequent recovery on the
existing local-fast service. Production PIDs/argv and four inactive experimental
units match before/after; original WP5 evidence is unchanged.

**Limitations:** no authenticated hosted live calls, fresh WebGPU/MLC model run or
Bedrock deployment. Gemini tools, Interactions and signed continuation remain
unsupported; text-only stateless scope is explicit. WebLLM and Bedrock are deferred
pending demonstrated consumer contracts. OpenRouter signed reasoning continuation
fails explicitly. Candidate list is not a promise to implement every provider or
spend on remote services. These are integration observations, not model
qualifications or sustained-load guarantees. **At WP6 delivery:** WP7 was not started. Its separately authorized outcome is
recorded below.

**PR33 review follow-up:** package installation now explicitly includes source JSON
in every TypeScript project; clean nested builds and Git-dependency consumers are
checked through npm and pnpm without relocating their stores. See the
[installation correction](verification/wp6-review-followup-2026-12-14.md).
[Embedding requirements](EMBEDDING-REQUIREMENTS.md) were assessed against current
consumer interfaces and explicitly deferred; no embedding operation or consumer
policy was added. These corrections are merged in PR33. WP7 pins the approved merge and verifies ordinary-store installation before retiring the BML installation workaround.

## 7. Software engineering and agent execution gauntlets

**Objective:** a reproducible engineering evaluation laboratory, including isolated
work and actual longitudinal project evolution, guidance conditions, architectural
invariants and cumulative efficiency. BML owns experiments, controlled tools,
acceptance and evidence; ArcanAI retains execution/protocol/telemetry ownership.
Engineering-guidelines owns authoritative skills, consumed as immutable versioned
experimental data. Consumer production orchestration remains outside both.

**Existing mechanisms reused:** Test Cards, variant/gauntlet composition,
evaluation plans, native batch-aware controlled tool loop, public ArcanAI runtime
client, exact prepared-input accounting, durable partial-evidence journal,
statistical execution-consistency projection, generated catalog, Test Builder and
capability dashboard. Existing historical scoring and raw artifacts remain intact.

**Required new behavior implemented:** one Node-only engineering driver with
bounded persistent workspaces, finite project-call/file/overlay acceptance,
read-only execution namespaces and verified kernel resource ceilings. Scenarios,
initial project variants, stage selection, requirements, guidance sources and
policies are declarative. No challenge-specific engine branches, provider parser,
unrestricted shell, production coding agent or parallel evidence store was added.

**Experimental coverage:** source ownership comprehension; regression correction;
behavior extension; independently owned definitions; genuinely new JSON delivery;
ordered bounded batching; replaceable shared formatting; retirement of an obsolete
channel; continued definition-only development with unchanged executable bytes.
Actual resulting project state persists between stages; failed trajectories are
never repaired from reference code. Starting architecture comparison uses embedded
versus external definitions with equivalent initial observable behavior. Broader
architectural quality remains human-reviewed rather than inferred from file counts.

**Guidance and statistical contract:** no additional guidance versus pinned
architecture-review/refactoring skills at engineering-guidelines
`19ae350d03cc05d652e96f2e743cf9c53b849589`. Raw contents, paths, digests, instruction
ordering and placement are recorded. Six planned trajectories, fourteen isolated
tasks and four comprehension conditions across Qwen3-8B and Qwen4 nonthinking use
8192 output/32768 context. One domain, no independent project sampling and fixed
condition order justify descriptive comparisons only, with no population intervals
or causal claims about skill effectiveness. WP8 remains unstarted.

**Verification:** Linux namespace containment, actual cgroup limits, read-only
project mounts, absent host credentials/network/oracles, bounded output/workspace,
path/link rejection, cancellation and subsequent execution, dead-owner recovery
with durable snapshot publication, both ideal starting architectures/all nine
stages, actual state continuity, blocked-stage preservation and acceptance replay.
Final verification passed 108 Node and 214 Vitest tests, typecheck/build,
74-card inventory and frozen source/catalog/report freshness. Fourteen
OS-dependent tests are explicitly skipped by default CI; the dedicated Mini run
passed all 17 isolation tests. Real browser verification passed 25 dashboard and
15 authoring/inspection checks, including browser export/CLI validation without
inference. Replay matched all 63 measured engineering stages, preserved 11
unmeasured states and found zero mismatches. Independent continuation checks
compare the actual failed-stage state, canonical starting messages, guidance and
acceptance contract. All 245 historical catalog profiles are unchanged; no
historical raw artifact was modified or deleted. Seven new conditions add seven
profiles to the existing catalog.

**Representative live outcome:** four frozen reference jobs and three separately
frozen diagnostic jobs were attempted. Of 78 planned stage/control observations,
67 completed (including incorrect solutions), one is partial and ten are
unexecuted. No engineering qualification is granted. Qwen3-8B passed three of nine
embedded-baseline stages with either guidance condition; Qwen4 without additional
guidance passed eight, while guided Qwen4 passed six before a partial retirement
stage and blocked successor. Both Qwen4 conditions passed isolated refactoring
and retirement. All comprehension controls failed the exact path-valued JSON
contract, often with relevant prose; this is not evidence of absent comprehension.

Skills produced mixed paired observations, with increased input overhead and no
causal efficacy conclusion. Guided Qwen4 encountered a 120-second SDK idle timeout;
subsequent independent tasks succeeded on the same client/runtime. Its separately
identified exact-state continuation uses a bounded prefill-aware operational
profile, preserves the failed attempt and still fails terminal/definition-only
criteria. A new labels project authored without engine changes demonstrates
visible verification failure/recovery; Qwen4 passes both stages and Qwen3-8B fails
a hidden type check. No ideal project replacement or retroactive score repair.

The embedded trajectories took approximately 513/483 seconds (8B none/skills)
and 1075/1783 seconds (Qwen4 none/skills, last partial). Whole-plan costs cover
different amounts of executed work and are not equivalent-workload comparisons.
Provider usage, exact prepared input, preflight, generation and request-inclusive
timing remain distinct; failed-request token usage and exact guidance/inspection
splits are unavailable. Maximum observed Qwen4 process high-water memory was
19.827 GiB; host swap reached 3.152 GiB and paging/SSD activity materially increased.
No OOM or host guard stop was observed, but absence of production contention is
not established. Production PIDs/arguments/configuration and health were preserved;
experimental services and temporary resources are stopped/cleaned.

**PR/status:** [BML PR42](https://github.com/jasonmcalpin/browser-model-lab/pull/42)
contains implementation, immutable raw evidence, generated projections,
[comparative report](https://github.com/jasonmcalpin/browser-model-lab/blob/87ccfd1736a39ca9925e59362271831dbc30e647/docs/benchmarks/engineering-lab-mini-2026-12-15.md),
[laboratory contracts](https://github.com/jasonmcalpin/browser-model-lab/blob/87ccfd1736a39ca9925e59362271831dbc30e647/docs/ENGINEERING-LAB.md)
and [verification evidence](https://github.com/jasonmcalpin/browser-model-lab/tree/87ccfd1736a39ca9925e59362271831dbc30e647/docs/benchmarks/verification/engineering-lab-mini-2026-12-15).
Original reference (`64399b3`), diagnostic (`12e66c6`) and release (`5dcdc99`)
source freezes remain separate. Lifecycle/replay/UI corrections do not redefine
which source produced original observations. [Final-head BML CI](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49457757749)
passed on `87ccfd1736a39ca9925e59362271831dbc30e647`, including ordinary-store
installation, SDK public import, historical projections, engineering freeze,
catalog, tests, typecheck, build and Vite smoke. Final PRs remain unmerged for review.

**Dependency:** BML pins the approved merged WP6 revision `eb72f913...`; ordinary
pnpm installation and SDK public imports pass without the retired store workaround.
Final CI also exposed and corrected WP5 preparation deriving its historical SDK
identity from the current package installation. The definition now pins the
already-recorded old revision; study bytes remain identical to main, with no
historical evaluation or score changes. No new ArcanAI execution contract was
necessary. The separate roadmap PR changes
only this authoritative document.

**WP7 review corrections (PR42 / this PR):** the wrapper imports submitted
JavaScript into its own process. Host-owned expected values and scoring do not
authenticate stdout or prove actual function returns. Call results are now
explicitly cooperative-module observations with untrusted-process provenance;
adversarial return provenance is not established. The host rejects ambiguous or
malformed result records, selected wrapper interference and ordinary premature
termination as unmeasured. A retained negative OS test demonstrates that a fully
forged report plus native termination can still defeat those protocol defenses.
No marker/nonce/file descriptor is presented as a security compartment. Engineering
qualification is rejected; host containment and cooperative acceptance have
separate threat models. Original live results remain conditional observations.

Cleanup now requires affirmative recognized systemd state, zero MainPID and
empty/absent recorded cgroup, with stop failures preserved separately. Unknown or
failed termination retains a durable recovery lease, blocks subsequent engineering
execution and propagates partial evidence. A separate operator-recovery gate
prevents concurrent recovery from releasing a newer lease. Recovery publishes
fsynced evidence before releasing the gate; unknown state, malformed leases or
crashed recovery remain fail-closed operator prerequisites. Original per-call
cleanup was not retrospectively established by old success labels.

The corrected runner reuses saved project snapshots for separately identified
review replay, rather than rerunning model inference or editing scores. Historical
raw artifacts, all 252 current catalog profiles and prior source manifests remain
unchanged. New review manifests preserve correction source separately. See the
[review verification](https://github.com/jasonmcalpin/browser-model-lab/blob/532c32b1a1e28658533cbb4dc16c439575a0f005/docs/benchmarks/verification/engineering-lab-review-2026-12-15/README.md)
for actual regression and replay evidence. The existing catalog identity includes
the new explicit integrity settings, so
future corrected runs cannot pool silently with historical process reports. The
Node collection entry checks the gate before model selection/initialization.
Local review verification passed 109 Node and 221 Vitest tests (16 OS checks
explicitly skipped by default), all 26 dedicated Mini isolation tests, typecheck,
build, 25 real-browser checks, inventory/freeze/catalog/report reproduction and
an early collection-gate integration probe. Saved-state replay matches all 63
measured stages and preserves 11 unmeasured stages, with affirmative cleanup for
every replayed call; it does not authenticate historical returns or original
cleanup. Acceptance/lifecycle source equivalence to the replayed commit is checked
separately from subsequent entry/identity changes. No SDK changes, new production
service settings or WP8 work are included.
[Review final-head BML CI](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49462222016)
passed on `532c32b1a1e28658533cbb4dc16c439575a0f005`, including ordinary dependency
installation, frozen input integrity, preserved historical projections, tests,
typecheck, build and Vite smoke. Both PR42 and this roadmap PR remain unmerged.

**Failure-semantics audit before merge:** implementation guidance follows
engineering-guidelines `785536ac8eca3bc79b1a0a6e002fdeb89e9ef6f6` and its new
failure-semantics skill; original experimental guidance remains pinned unchanged.
The remaining broad acceptance catch, missing-baseline default and cleanup-error
replacement paths were reproduced with failing tests and corrected. Evaluator,
infrastructure and unknown failures are unmeasured (`passed: null`). Only completed
predicate observations establish negatives. A host-observed required entry-file
absence is a genuine contract violation; loader/serializer uncertainty alone is
not an incorrect functional answer. Typed workspace violations retain their own
scope without failing an unmeasured unrelated predicate.

Original error names, messages, codes, declared classifications, retryability,
causes/aggregate errors and authorized diagnostics are preserved separately from
normalization with explicit bounds. Primary and secondary failures survive probe
cleanup, cancellation, stage/final snapshot and workspace disposal errors.
Completed checks remain recorded, unknown snapshots remain null, and private
visible-verification diagnostics do not enter model receipts. Missing/unexecuted
variants have null outcomes; incomplete qualification ratios remain null with
insufficient coverage rather than a fabricated zero or negative qualification.
Future contract v3 observations have distinct existing catalog identity. Cancellation or other unmeasured cases
make collection completion partial rather than completed-with-failed-cases. A
regression captures successful work followed by cancellation between cases;
measured work remains preserved and unexecuted work remains null.

Release verification passed 109 Node and 233 Vitest tests (19 OS tests skipped by default),
all 38 dedicated Mini isolation tests, typecheck/build, definition freshness and
source/catalog/report checks. Targeted saved-state replay covers 27 stages from
two affected Qwen3-8B trajectories and a Qwen4 mismatch control. Twenty-six stages
retain identical boolean observations; the remaining stage has 19 historical
loader-only false-to-null verification differences. Three other loader negatives
remain supported by independently observed entry-file absence. These are new
verification dispositions, not replacement scores. All seven original raw
artifacts, original scores, generated summaries, all 252 catalog profiles and
previous manifests remain unchanged. No model campaign was repeated, provider
contract changed, production service altered or WP8 begun. The separate audit
[audit report](https://github.com/jasonmcalpin/browser-model-lab/blob/5a074f364d6b80b233c11e08ebef3f0cf5f689e4/docs/benchmarks/verification/engineering-failure-semantics-2026-12-15/README.md)
and [final-head BML CI](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49472162311)
record this outcome. CI passed on `5a074f364d6b80b233c11e08ebef3f0cf5f689e4`,
including the approved SDK installation/import, historical projections, frozen
inputs, tests, typecheck/build and Vite smoke. PR42 and this roadmap PR remain
unmerged for review.

**Remaining limitations:** small Node ESM projects only; Linux bubblewrap/user
systemd prerequisites fail explicitly elsewhere. Browser cards can be authored and
exported, while actual project execution is Node-only; no dedicated visual stage
editor. Per-guidance/inspection token splits, sandbox peak memory, general code
duplication and broad maintainability are unmeasured. Correlated stages are not
independent samples. Passing named invariants does not establish production
readiness or autonomous engineering authority. No production service/routing
changes or WP8 implementation are authorized by this delivery. No complete
nine-stage model trajectory passed. Only 8192 output and nonthinking conditions
were tested; actual prepared input peaked at 6152 tokens, so allocated 32K is not
dense long-context verification. Earlier placeholder-language requirements and
sparse public feedback limit broader architecture conclusions; numerical turn
ceilings were recorded in policy but not repeated in model prompts. Future
research should vary independent projects, order, guidance revisions, public
feedback and reasoning modes. **Next:** WP8 remains deferred pending separate
consumer-specific architecture/requirements review and authorization.

**WP7 merge reconciliation:** BML PR42 merged as `484fe10` and ArcanAI PR34 as
`cf1c25a`; both post-merge CI runs passed. Earlier unmerged-status statements above
record their historical review checkpoints. WP8 starts from those merged trees.

## 8. Evidence-informed model selection — public Pi integration

**Objective and authorized consumer:** Pi is the first external consumer, through
its supported extension/provider/package mechanisms. It replaces the earlier
unnamed-consumer deferral for this work package. ArcanAI remains host-independent;
BML remains an independent evaluator. Pi-specific behavior and selection policy
live in the separately installable `@arcanai/pi-integration` package under
`integrations/pi`, outside the SDK package/workspaces. Neither core acquires a Pi
or private-repository dependency. Pantheon, Aether, Taro, AI Gateway and Code
Gauntlet retain their own integration and policy ownership.

**Consumer architecture review:** reviewed current Pi provider, extension and
package documentation at `9073d367` and the published 1.10.0 package contracts.
Uses `registerProvider`, Pi's actual package loader, commands, model registry,
`setModel` and assistant stream events. ArcanAI performs inference through its
existing public SDK and explicitly registered OpenAI-compatible/Ollama plugins.
Pi continues to own tool authorization and execution. There is no fork, second
provider parser, gateway requirement, SDK routing policy or BML inference engine.
No core public execution or usage contract changed.

**Implemented behavior:** versioned JSON consumer policies combine pinned BML
profiles/observations and effective ArcanAI capabilities. They express capability
requirements, known resource floors, evidence age/status, scoped performance and
reliability thresholds, cost filters and lexicographic preferences. WP5 intervals
require matching model/runtime/hardware/protocol/dependency/budget conditions and
retain their finite-frame interpretation. Partial/incompatible/missing evidence
stays unavailable; discovery evidence is never promoted to model qualification.
Every decision records selected/rejected candidates, reasons, unavailable metrics,
source/policy digests and limited identity assurance. Requests revalidate; failures
never silently switch the selected model or reduce its approved output budget.

**Cost contracts:** BML's existing pricing/task-cost specification had no executable
interchange schema. Optional version-1 public pricing and task-cost schemas in [BML PR43](https://github.com/jasonmcalpin/browser-model-lab/pull/43) now
separate measured nullable usage, versioned/provenanced price definitions,
estimates and reported charges. API, subscription, local, self-hosted and unknown
cost conditions remain distinct. Per-attempt failure/retry costs are retained;
incomplete coverage yields unavailable task totals. Consumer policies can compare
same-task observations and impose recorded-task budget admission. No unavailable
price is treated as free; no future spending enforcement, billing/quota ledger or
new historical cost-per-success study is claimed. Existing evidence/catalog bytes
remain unchanged. See BML's `docs/COST-EVIDENCE.md` and the package cost module.

**Pi accounting compatibility:** numeric display requirements cannot represent all
SDK unknowns. Nullable diagnostics/session records remain authoritative, distinguish
measured zero from unknown, and visibly label placeholders. Placeholders never feed
selection, our estimates, qualification or budget checks. Measured consistent
input/output totals are required for successful Pi compaction accounting; unknown
totals yield an integration error with partial output retained. Cache-active
requests/history are blocked where missing cache-write splits would fabricate
cache analysis. Warming is not advertised and is vetoed. Third-party budgets that
read numeric display fields are unsupported; no built-in monetary spending limit
was found in the reviewed Pi session/agent paths. Core accounting remains unchanged.

**Verification and delivery:** the WP8 worklog records executed SDK/BML/package
checks, actual Pi session/package loading, deterministic HTTP integration and
recovery scenarios, cost regression tests, isolated packed installation and source/
historical preservation. The working example runs Pi against an explicitly labeled
synthetic protocol service. It is not a model campaign or a model-quality claim.
PRs remain unmerged for review; final commit/CI references are recorded on the PRs.

**Operational prerequisites:** initial public npm/Git installation and Node >=22.19
are required. Pi 1.10.0 is independently installed. Operators supply reviewed
configuration, pinned public BML evidence, explicit plugin endpoints, capabilities,
limits and any credential environment variables. Missing required credentials or
invalid definitions fail visibly. Pricing/cost supplements are optional; missing
ones remain unavailable. No services, production routing, model downloads or paid
calls were introduced. The core has no new runtime prerequisites.

**Limits:** text/native tools through the two finite provider integrations only;
image/audio/video, opaque signed-reasoning handoff, OAuth, deferred work, arbitrary
sampling/reasoning controls and automatic provider substitution fail explicitly.
Endpoint inventory is an advertisement, not independent runtime/artifact attestation;
operators own the pinned profile/card/deployment mapping. Full caching/accounting
compatibility, external billing guarantees and arbitrary third-party budget plugins
are not established. Real hosted billing, broad live model/hardware qualification,
interactive TUI usability and other Pi versions remain unverified. See
[integration installation/configuration/example and limitations](../integrations/pi/README.md).

**WP8 merge reconciliation:** BML PR43 merged first as `6746b41`, then ArcanAI
PR35 as `7e24075`. All post-merge SDK, consumer-install, Pi, BML and cost-contract CI
passed. Earlier review-status statements above retain their historical checkpoint.

## 9. Public SDK packaging, publication and adoption

**Authorized outcome:** prepare and verify the SDK and separate Pi integration for
public adoption, with packaging, release management, installation, README, API
documentation and working examples. Prepare artifacts only. **No package publication,
release tag or service deployment is authorized by this delivery.** Release
preparation is **complete**; the owner authorizes merging PR36, including its
licensing and publication safeguards. Publication is explicitly deferred pending
IP review, license authorization and the separate publication gates below. This
hold does not block engineering work, review or merging independently authorized
changes. Exact source/CI/artifact evidence is recorded in the WP9 worklog and PR.
Registry availability is not implied by a successful build.

**Distribution design:** preserve `arcanai` and its established public provider/card/
conformance subpaths. Six provider implementations remain independently authored,
private workspace modules bundled in the SDK artifact; no speculative new plugin
registry packages or consumer/provider dispatch layers. Pi remains independently
installable and entirely outside SDK/BML dependencies. Existing reviewed Git installs
and their prepare-build regression remain supported for BML and other consumers.
No consumer pins, runtime/card contracts or historical artifacts are migrated.

**Release preparation:** one schema-validated JSON plan owns names, proposed SemVer
candidate versions/channel, owner, licensing, payloads and exact inter-package
versions. Both SDK and Pi remain UNLICENSED pending intellectual property review;
MIT is preferred intent only, with no grant authorized. Source and staged review
packages retain `private: true`; plan/schema/receipts preserve the publication hold.
Local/CI staging emits built, script-free SDK/Pi tarballs and digest/file-inventory receipts bound to source and
toolchain. The Pi candidate uses the exact SDK candidate version rather than a Git
URL. Exclusive preparation locks, immutable output, failure-visible cleanup and
non-overwriting verification receipts avoid silently replacing reviewed evidence.
Dirty development artifacts are explicitly ineligible for publication.

**Acceptance:** verify complete runtime/schema/JSON assets, ESM and declaration
exports, independent dependency boundaries, clean npm/pnpm tarball installs with
scripts disabled, public API usage and installed SDK/Pi examples. Preserve the
optional embedded runtime dependency and explicitly test its declaration imports
when installed. Documentation covers installation, upgrades/rollback, API/provider/
capability/error/nullable-accounting contracts, support/runtime boundaries, release
ownership, deprecation and provenance. Deterministic examples are labeled separately
from operator-configured live examples. Fixture/package checks do not establish
Mac model, browser/WebGPU, authenticated hosted or billing qualification.

**Publication gate and operational requirements:** publication requires separate
explicit approval of the exact versions/channel/tarball digests, confirmed npm
account/scope/name ownership, explicit license authorization after IP review and
final verification. Registry identity is not established by a 404 or the GitHub repository owner. Local receipts
are not signed npm provenance. No publishing workflow, npm token or OIDC publishing
permission is provisioned. Initial preparation/install needs standard Node/npm/Git/
registry access and the documented release-tool prerequisites; runtimes/endpoints,
credentials and weights remain operator-configured and optional to artifact tests.

**Retained requirements:** public adoption does not authorize removal of Git
compatibility or relaxation of any earlier capability/security/registration,
historical evidence, card migration or consumer-upgrade requirement. Pi nullable
accounting/cache paths stay blocked where its numeric fields could mislead; third-
party spending enforcement is not claimed. Full signed/opaque reasoning and Gemini
continuation/Interactions, richer modalities/embeddings, lifecycle/residency,
WebLLM/Bedrock and other providers, browser and real Mac/hardware acceptance,
BML/Aether parity and genuine live/billing evidence remain deferred under their
existing contracts. WP10–13 organize proposed work without swallowing those deferrals.
See [release management](RELEASES.md), [installation](INSTALLATION.md),
[API reference](API.md) and [support matrix](SUPPORT.md).

## 10. Model security assessment and adversarial testing — proposed

**Objective:** measured, threat-model-scoped assessment of model behavior and its
execution/evidence boundaries. Define adversaries, trust/authorization boundaries,
fixture populations, prompt/tool/context injection and data-exfiltration threats,
malformed/adversarial outputs, availability/resource failures and reporting limits
before implementation. BML owns frozen fixtures, scoring and immutable evidence;
SDK/host owners retain their own parser, permission, isolation and recovery duties.

**Acceptance:** reproducible adversarial tests, bounded resources, retained original
and partial/unknown outcomes, independently inspectable source/evidence and stated
coverage. Passing observations do not confer safe deployment, tool authority,
adversarial result provenance or general security qualification. Preserve WP7's
untrusted same-process limitations and existing fail-closed cleanup contracts.
No assessment campaign or security implementation is included in WP9.

## 11. OpenCode integration — proposed

**Objective:** separately installable consumer integration using reviewed supported
OpenCode extension/provider contracts and ArcanAI public interfaces. Review current
consumer requirements before coding; no upstream fork or core dependency on the
consumer. Selection policy, permissions, context/tool orchestration and billing
responsibilities remain consumer-owned; BML remains the evidence provider.

**Acceptance:** actual consumer installation/discovery and model invocation, explicit
registration/auth, capability/identity matching, cancellation, partial/error/unknown
propagation and subsequent recovery. Record incompatible/unsupported consumer
features and operational prerequisites explicitly. No OpenCode integration is
implemented or implied by Pi support or this roadmap entry.

## 12. Continue integration — proposed

**Objective:** separately installable consumer integration through reviewed supported
Continue provider/extension mechanisms, preserving the same public SDK/evidence and
consumer-policy ownership boundaries. Establish actual editor/host/runtime and
installation contracts before implementation; do not copy provider engines or
introduce a Continue/private-repository dependency into SDK or BML.

**Acceptance:** verifiable installation, model discovery/selection, required feature
negotiation, explicit credentials/authorization, correct streaming/tool/context
behavior where supported, cancellation/error/unknown handling and recovery in the
real consumer. Compatibility, retained limitations and upgrade policy must be
observable. No Continue integration is included in WP9.

## 13. Pricing catalog discovery and maintenance — proposed

**Objective:** maintain versioned provenance-bearing pricing definitions and scoped
cost evidence from approved sources. Discovery must distinguish API rates, consumer
subscriptions/prepaid quotas, local execution, self-hosted allocations and unknown
costs. Record source identity, retrieval/effective periods, currency, region/tier/
model/version and applicable units/conditions; retain old snapshots used by evidence.

**Acceptance:** reproducible collection/validation and operator review, explicit
freshness and ambiguous/unavailable source handling, visible changes/deprecation,
and testable maintenance/recovery behavior. A fetch failure cannot become zero,
free pricing or confirmed absence. Estimates, usage and reported charges stay
separate; no implicit currency conversion or retrospective repricing of historical
runs. Discovery grants no API access or spending authority. Automated collectors,
current market-price ingestion and billing-enforcement systems are not implemented
by WP8's manual contracts or WP9's packaging.
