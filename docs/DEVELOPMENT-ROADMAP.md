# ArcanAI and Browser Model Lab development roadmap

This is the authoritative cross-repository roadmap. ArcanAI owns execution and
provider interoperability; BML owns model evaluation, evidence and qualification.
Consumers own authorization, routing, orchestration and domain decisions. Other
repositories should link here rather than maintain another copy. Repository
status is based on ArcanAI `adbcaaf` and BML `ba80c34`, plus the WP1 changes in this
branch. These are implementation findings, not universal runtime qualifications.

| Order | Work package | Owner | Status | Dependency |
| --- | --- | --- | --- | --- |
| 1 | Provider conformance and capability discovery | ArcanAI | Implemented and verified; final PR remains open | Existing provider/card contracts |
| 2 | Model comparison and capability dashboard | BML | Next; implementation not started | Existing immutable catalog and identity contracts; WP1 metadata where useful |
| 3 | Knowledge curation gauntlet | BML | Planned | Test inventory, generators and deterministic scorer contracts |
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
is the implementation review boundary and remains unmerged. Executed evidence is
recorded in the engineering report. No BML dependency change is needed for compatibility verification.

**Limitations:** hosted live access, Mac CPU/WebGPU hardware acceptance, opaque
reasoning continuation, canonical structured-output enforcement, automatic runtime
probing and centralized residency management remain outside this delivery. See
report for finer provider-specific limits.

## 2. Model comparison and capability dashboard

**Objective:** interactive responsibility-based exploration of existing evidence.
**Existing:** BML model-card UI, result presentation, raw evidence, generated
versioned capability catalog and declarative test inventory. A new dashboard must
reuse these authorities rather than create a second evidence store.

**Changes:** compare model/runtime/hardware, category/difficulty, budget/context,
reasoning mode, latency/throughput/resources, provenance and historical/current
contracts; expose unmeasured and partial evidence clearly. Review actual UI and
catalog projections before deciding what needs a new component.

**Acceptance:** an operator can inspect the evidence behind comparisons and filter
incompatible conditions; no aggregate rank substitutes for responsibility evidence.
**Verification:** deterministic projections, identity/filter tests, accessible UI
flows and representative evidence fixtures. **Dependencies:** catalog schema and
historical comparability. **PRs:** BML PR34–37 establish foundations; no WP2 PR.
**Limitations/status:** not implemented by WP1; resource measurements are optional
and cannot be invented for older runs.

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
