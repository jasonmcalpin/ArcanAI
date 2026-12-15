> Historical WP1 implementation inventory. For current WP6 provider decisions and WP4 structured output support, use [Provider ecosystem](PROVIDER-ECOSYSTEM.md) and [Structured output](STRUCTURED-OUTPUT.md). Existing evidence below remains attributed to its original revision.

# Provider implementation and verification inventory

Reviewed against ArcanAI main `adbcaaf` and BML main `ba80c34`; WP1 corrections are
identified below. Source contracts and executable tests take precedence over old
forward-looking sketches. This inventory concerns execution interoperability,
not model quality, tool authorization or qualification.

| Area | Before WP1 | WP1 result / remaining limit |
| --- | --- | --- |
| Explicit registration, named instances, card resolution | Existing and verified | Preserved; discovery performs no I/O |
| Package manifests, exports | Existing and verified; five bundled unpublished workspace plugins | Public conformance subpath added; independent semver/registry releases still missing |
| Capability declarations | Partial: four host-declared adapter flags | Optional finite plugin descriptors, scoped model/runtime evidence, tri-state effective discovery; no automatic attestation |
| Requirement/limit negotiation | Partial: explicit four flags and host token/capture limits | Additional explicit requirements, sampling restrictions, known model/runtime output/context constraints; legacy four retain adapter-level semantics |
| Native tool arrays / receipt histories | Existing and verified in compatible plugin; other providers insufficiently checked | Shared association validation for native HTTP histories; Anthropic batch grouping and Ollama originating IDs corrected; no tool execution |
| Reasoning streams | Existing and verified for compatible `reasoning_content`, Ollama thinking and Anthropic deltas | Responses summaries now preserved separately; no private chain-of-thought demand or invented usage splits |
| Usage and timing | Existing, provider-dependent | Responses cached/reasoning/aggregate usage corrected; Ollama prompt/generation ns normalized to ms; absent counts stay absent |
| Output-limit termination | Compatible, Ollama and Anthropic already represented termination | Responses `response.incomplete` retained as successful execution with explicit provider reason, not correct/complete model answer |
| Context accounting | Existing verified llama.cpp apply-template + tokenize helper; BML preflight | Preserved; optional core context accounting validates caller-supplied exact prepared count against observed allocation; helper cost remains outside SDK request timing |
| Metadata inspection | Existing verified explicit `/models`, llama.cpp `/props` helper | Observation remains endpoint metadata, not independent deployment identity; no universal inspection interface claimed |
| Streaming supervision | Existing and verified core heartbeat/idle/total, prefix retention | Preserved; argument fragments now obey host aggregate capture ceiling; combined reported token splits validated |
| Cancellation and recovery | Existing core supervision, plugin signals; incomplete shared coverage | Shared applicable cancellation/timeout/recovery checks and stream cleanup verification; no guarantee remote work stopped |
| Lifecycle | Existing Transformers loader/dispose and busy guard; optional unused start/stop hooks | Host owns startup/stop/dispose invocation; no automatic registry disposal or machine-wide residency management; broader lifecycle unification deferred |
| Error contracts | Existing codes/statuses, uneven safe transport errors | Additive category/status/retryability where established; configured credential redaction in hosted/Ollama failures; arbitrary plugin log sanitization remains unverified |
| Partial suite/trial publication | Existing BML PR34 correction | Outside ArcanAI ownership; focused BML integration preserved |
| Structured output | Existing provider-specific native option passthrough | Baseline serialization checks and capability metadata; canonical enforcement/validation remains WP4 |
| Conformance | Existing individual core/plugin tests | New reusable capability-aware runner, finite reviewed cases, machine-readable reports; separate from BML catalog |

## Provider scope

| Plugin | Existing execution path | Verified contract scope | Explicit exclusions / unknowns |
| --- | --- | --- | --- |
| Ollama | Native `/api/chat` NDJSON, text, thinking, native calls | Request mappings, streaming, IDs/continuation, usage/timing, errors, cancellation/recovery fixtures | Image transport, embeddings, count/inspect/load APIs absent; old live service may differ; no claim every native option/version is supported |
| Transformers.js | Execute-only adapter over injected or owned pipeline/direct-model runtime; limited one-image user prompt | Controlled SDK loading, CPU port, tokenizer/protocol helpers, busy guard, generation and disposal tests; shared applicable checks | Observer callback is not normalized incremental SDK streaming; prompted tool parsing is not native tool calls; no exact input usage, portable reasoning stream or fresh hardware qualification |
| Compatible Chat Completions | Operator-selected `/v1/chat/completions` SSE | Text/reasoning/native calls and fragments, usage, bounded diagnostics, strict native history, explicit llama.cpp inspection/count helpers | Other compatible endpoints may lack any extension; reasoning control is not exposed by request; helper availability must be selected/observed; no automatic model/runtimes |
| OpenAI Responses | Direct text-only `/v1/responses`, `store:false` | Request roles, function items/fragments, summary deltas, reported usage, completed/incomplete outcomes, errors and controlled recovery | Hosted service not live verified; no image/embedding/runtime lifecycle; full reasoning-item continuation is not represented |
| Anthropic Messages | Direct text-only `/v1/messages` SSE, version default `2026-10-21` | System separation, supported roles, thinking deltas, tool blocks/fragments, batched receipts, usage, terminal state and errors | Hosted service not live verified; images, signatures/redacted reasoning continuation and native structured output absent; latest version disallows temperature/top-p |

The built-in descriptor JSON files are the executable integration declarations.
A supported integration feature can remain **unknown** for the selected model and
runtime. Model and runtime claims may explicitly deny it. Conformance reports
record what was tested; they do not turn all plugin declarations into runtime
proof. A known endpoint allocation is not a model-advertised maximum.

## Architecture and requirements findings

The existing plugin boundary remains coherent: provider parsing and normalization
stay in plugins; shared role/call association, capability validation and bounded
capture are reusable execution contracts. No provider-name switches, evaluation
engine, SDK-owned tools, application retry policy or central resource manager are
needed. Static provider descriptors and conformance selections are data files.

Consequential gaps addressed: empty/unmatched receipts could reach hosted APIs;
Anthropic emitted empty text blocks and separated one batch's receipts into several
messages; Ollama dropped protocol IDs and did not cancel its reader; Responses
omitted summary/usage fields and misclassified length termination. Four regression
tests fail against the retained base and pass with corrections. Reviewed source
and official versioned documentation establish these discrepancies; aggregate BML
scores are not the authority for them.

Known gaps intentionally retained: full signed/opaque reasoning conversation
continuation, generic embedding/modality APIs, richer lifecycle admission,
provider-side constraint proof and new provider plugins. They require independently
scoped contracts and belong to later roadmap work. Do not infer that currently
accepted raw provider options establish model compatibility or schema enforcement.
