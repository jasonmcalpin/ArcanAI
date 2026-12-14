# ArcanAI and Browser Model Lab development roadmap

This is the authoritative cross-repository roadmap. ArcanAI owns execution and
provider interoperability; BML owns model evaluation, evidence and qualification.
Consumers own authorization, routing, orchestration and domain decisions. Other
repositories should link here rather than maintain another copy. Repository
status is based on merged ArcanAI `1130b6e` and BML `ba80c34`, plus the reviewed
implementation boundaries linked below. WP2 is implemented and locally verified
in BML PR38, awaiting review and merge. These are implementation findings, not
universal runtime qualifications.

| Order | Work package | Owner | Status | Dependency |
| --- | --- | --- | --- | --- |
| 1 | Provider conformance and capability discovery | ArcanAI | Merged and verified (PR27) | Existing provider/card contracts |
| 2 | Model comparison and capability dashboard | BML | Implemented and verified; BML PR38 awaiting review | Existing immutable catalog and identity contracts; WP1 metadata where useful |
| 3 | Knowledge curation gauntlet | BML | Next; not started | Test inventory, generators and deterministic scorer contracts |
| 4 | Structured output interoperability | ArcanAI | Planned | WP1 capability provenance and conformance baseline |
| 5 | Statistical reliability | BML | Planned | Versioned fixture populations and evidence identity |
| 6 | Provider ecosystem expansion | ArcanAI | Planned | WP1 conformance; demonstrated consumer requirements |
| 7 | Software engineering and agent execution gauntlets | BML | Planned | Test cards, controlled tools and evidence lifecycle |
| 8 | Evidence-informed selection | Authorized consumers, with ArcanAI/BML interfaces | Design only; separate consumer review required | Mature execution and qualification evidence; consumer-specific architecture review |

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
contains the complete implementation and verification; awaiting review and merge.
No ArcanAI execution or dependency-integration PR is required. WP2 implementation
is complete; final PRs are not automatically merged.

**Remaining limitations:** the catalog has no linked process RAM, thermal or SSD
consumption telemetry; these are unavailable, distinct from declared host capacity
and cache storage. Sparse trials, legacy metadata/methodology gaps and observed-only
deployment identity limit comparability. The approximately 8.1 MiB catalog is one
lazy static snapshot, not a live availability probe; raw links need repository
access. Chromium and keyboard workflow verification do not establish cross-browser
or complete accessibility conformance. No statistical confidence or downstream
autonomous responsibility is inferred.

**Next:** WP3 knowledge curation, with its independent coverage/requirements review.
It has not begun. No later work package was implemented as part of WP2.

## 3. Knowledge curation gauntlet

**Objective:** consumer-independent knowledge extraction/curation evidence.
**Existing:** advanced reasoning knowledge synthesis and epistemic categories,
record/claim/revision/evidence fixtures, test cards, finite generators, graph and
supported-claim validators, discovery and qualification separation. Existing tests
already cover parts of this destination.

**Changes:** review remaining coverage for free-form concept discovery, duplicates,
material extensions, relationships, supersession, uncertainty and source retention;
compose/version cards and gauntlet using existing infrastructure. No Taro ontology
or dependency. **Acceptance:** distinct cases expose those capabilities with
objective contracts and declared unmeasured semantics. **Verification:** independent
fixture authority, alternative-valid/invalid answers, held-out variants, replay and
representative live runs. **Dependencies:** existing test inventory and scorer
revisioning. **PRs:** BML PR35/37 foundations; no WP3 PR. **Status/limitations:**
planned; deterministic free-form coverage requires requirements review rather than
an ungrounded lexical scorer or an automatic LLM judge.

## 4. Structured output interoperability

**Objective:** consistent execution contracts for native schema constraints, JSON
modes and explicitly authorized prompting, with validated output distinguished.
**Existing:** compatible `response_format`, Responses `text.format`, Ollama
`format`, plugin-owned option validation and prompted structured answers in BML.
WP1 verifies forwarding and baseline metadata only; a fixture response is not proof
that a runtime enforced a schema.

**Changes:** design required versus optional enforcement, schema dialects, refusal,
partial/length output and local validation without provider-specific core branches.
**Acceptance:** no silent native-to-prompted fallback; declared/enforced/prompted/
validated evidence remains distinguishable. **Verification:** provider protocol
fixtures, unsupported paths, malformed/partial results and authorized live checks.
**Dependencies:** WP1 capabilities and provider differences. **PRs/status:** no WP4
PR; planned. **Limitations:** no claim of universal JSON-schema enforcement now.

## 5. Statistical reliability

**Objective:** evidence beyond isolated successful examples. **Existing:** BML
trial policies, seeded finite generators, development/held-out variants, aggregation
and immutable per-trial observations. **Changes:** independent populations,
repeated trials, distributions and justified confidence intervals with declared
sampling assumptions. **Acceptance:** population/trial identities and uncertainty
are visible; repeated copies of one fixture do not masquerade as independent cases.
**Verification:** deterministic statistical reference calculations, partial/missing
trials, seeded reproduction and catalog identity checks. **Dependencies:** fixture
populations and trial evidence contracts. **PRs/status:** BML PR34–37 foundations;
no WP5 PR; planned. **Limitations:** small or biased samples cannot support general
reliability estimates.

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
**PRs/status:** no WP6 PR; planned. **Limitations:** candidate list is not a promise
to implement every provider or spend on remote services.

## 7. Software engineering and agent execution gauntlets

**Objective:** versioned evidence for comprehension, debugging, dependency and
architecture reasoning, bounded execution, decomposition, stopping and recovery.
**Existing:** production/advanced controlled-tool and agent behavior cases; advanced
reasoning planning, adaptation and systems cases; reusable cards and evidence.
**Changes:** identify missing software-specific coverage, isolated executable
fixtures and controlled capabilities without consumer coupling. **Acceptance:**
reproducible artifacts and concrete correctness/invariant checks, independent
qualification/discovery, bounded tools and cleanup. **Verification:** fixture
solvability, deterministic scoring, malicious/failed tool paths, partial evidence
and representative model runs. **Dependencies:** test cards and operational safety.
**PRs/status:** BML PR35/37 foundations; no WP7 PR; planned. **Limitations:** narrow
code cases cannot establish broad autonomous engineering authority.

## 8. Evidence-informed model selection

**Objective:** enable authorized consumers to combine BML behavior evidence with
ArcanAI effective execution capabilities. **Existing:** independently versioned
BML catalog and ArcanAI discovery; application routing remains application-owned.
**Changes:** separate consumer-specific architecture and requirements review,
evidence freshness/identity matching, policy and failure behavior. **Acceptance:**
no implicit authorization, provider/model substitution or authority from aggregate
scores; unknown/stale evidence is visible. **Verification:** consumer policy tests,
replay, incompatible identity and degraded-runtime scenarios. **Dependencies:**
consumer review and mature evidence, particularly WPs1/2/5. **PRs/status:** no WP8
PR; explicitly deferred. **Limitations:** no AI Gateway, Taro or application routing
implementation is authorized by WP1.
