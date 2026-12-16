# Public API reference

The emitted `.d.ts` files are the exact callable TypeScript contract. This guide
explains ownership and observable behavior; it does not replace runtime validation.
Source reference: [public index](https://github.com/jasonmcalpin/ArcanAI/blob/main/src/index.ts)
and [types](https://github.com/jasonmcalpin/ArcanAI/blob/main/src/types.ts).

## Engine and lifecycle

`createArcanAI(maxDiagnostics?)` / `new ArcanAI(maxDiagnostics?)` create an engine.
The ceiling is `off | basic | verbose | trace` (default `trace`). A request cannot
raise diagnostics beyond the host ceiling. Instantiation performs no provider I/O.

`engine.register(instance)` explicitly registers `{id, plugin, defaults?, limits?,
capabilities?, capabilityEvidence?}`. IDs must be unique. The plugin supplies a
stable ID and `stream` or `execute`; cards cannot import/install/register plugins.
Registration validates declarations but does not start a service or call lifecycle
hooks. `listInstances()` reports registered IDs/plugin IDs, not live availability.
Hosts own optional plugin start/stop and owned-runtime disposal after draining work.

`engine.capabilities(card, instanceId?)` returns a read-only effective view without
probing/loading a model. Each feature retains integration/effective support
(`supported | unsupported | unknown`), scoped evidence and known limits. Descriptors,
model declarations and host runtime observations are different sources. They do not
establish model behavior qualification or independent deployment attestation.

## Cards, options and dispatch

`parseModelCard(unknown)` validates/normalizes schema 1.0/1.1 execution-card data.
Invalid cards throw `CardValidationError`; invalid public options can throw before
stream setup. A card identifies plugin, instance, model, common generation options,
provider-owned options/profile/runtime, scoped capabilities and optional structured
output. It is not a credential store, permission grant or routing policy.

`engine.generate(request): Promise<GenerateResult>` consumes the same execution
path as `engine.stream(request): AsyncIterable<ExecutionEvent>`. Requests include:

| Field | Meaning |
| --- | --- |
| `card`, `messages` | Validated execution definition and ordered canonical history |
| `instance` | Explicit instance override; plugin/card compatibility remains required |
| `options`, `providerOptions` | Common generation settings and plugin-owned JSON settings |
| `requiredCapabilities` | Explicit requirements; unsupported/unknown requirements fail according to the existing capability contract |
| `context` | Exact prepared input/reserved output counts supplied by host/provider helpers; never an SDK estimate |
| `limits` | Request tightening of host token/capture/tool/diagnostic ceilings |
| `signal`, `timers` | Cancellation plus optional heartbeat/idle/total wall-clock controls |
| `diagnostics`, `onDiagnostic` | Bounded retained evidence and observational diagnostics |
| `captureReasoning` | Optional omission of retained reasoning text; not provider reasoning control |
| `structuredOutput` | Explicit prompted/native JSON/schema request and local assessment |

Common option precedence is instance defaults, then card, then request, constrained
by host ceilings. Unsupported/conflicting provider options fail. There is no automatic
provider/model fallback, retry, prompt repair, tool execution or requirement reduction.

## Stream and result semantics

Events include `started`, text/reasoning/refusal/tool deltas, completed native calls,
progress/heartbeats and one authoritative `completed` or `failed` terminal result.
A heartbeat is liveness, not model progress. Tool fragments are untrusted observations;
even completed calls require host authorization/validation before execution.

Results preserve `executionId` and `status` (`success | error | timeout | cancelled |
unavailable`), partial text/reasoning/calls when available, output status, provider
finish reason, optional usage/timings/metadata, bounded diagnostics and safe errors.
Inspect `outputStatus` (`complete | incomplete | refused`) and any structured-output
assessment separately. Successful invocation is not proof of correctness, truth,
qualification or successful agent-task completion.

Failure results retain available prefixes and provider evidence. Errors may include
code, message, category, retryability and HTTP status where established. Setup
validation can throw; `ProviderError`/error helpers and plugin-specific errors are
public subpath contracts. A cancellation/timeout does not prove remote execution or
billing stopped. Do not replay an ambiguous side effect without reconciliation.

## Usage, time and structured output

`GenerationUsage` fields are provider-reported optional counts: input, output,
total, cached input, reasoning and visible output. Missing means unavailable, not
zero. A provider-reported zero is still a measurement. Do not derive unreported
reasoning/visible splits. SDK request preparation/offset/completion/total timings
are separate from optional provider prompt/decode/rate measurements. Helpers outside
the SDK request have their own timing scope.

`validateStructuredOutput`, preparation/assessment helpers and card/request modes
support explicit `prompted-json`, `native-json` and portable `native-schema`.
Assessments distinguish valid, invalid JSON, schema mismatch, incomplete, refused,
tool call, unverified completion and not evaluated. Raw text remains available;
provider-requested constraints are not independently attested decoding enforcement.
See [structured output](STRUCTURED-OUTPUT.md) for the finite schema subset.

## Node cards, providers and conformance

`arcanai/node/cards` exports `readModelCards({root, path})`, bounded raw/synchronous
card-file loading and catalog errors. The host chooses the root/folder; traversal,
invalid cards and duplicates fail explicitly. Browser hosts provide their own JSON
assets. No inventory is hard-coded into the engine.

All six `arcanai/plugins/*` modules preserve their existing constructors, types,
IDs and helpers. Ollama accepts an endpoint; compatible HTTP accepts `baseUrl` and
optional key/headers; direct hosted plugins require operator credentials; the owned
Transformers loader requires its optional installed peer and an approved runtime
card. Follow the [support matrix](SUPPORT.md), not provider-name assumptions.

`arcanai/conformance` exports the applicable shared runner/report types. A scoped
fixture report establishes only the checks actually executed. Live auth, model
quality, hardware capacity and third-party provider deviations require separate
verification. The reference plugin example is packaged under `examples/plugins`.

## Pi package API

`@arcanai/pi-integration` exports `createIntegration(input, options?)`. Definitions
enter as unknown data and are validated against distributed config/BML/pricing/task
schemas. The instance exposes `models`, `decision`, `activatePolicy`, `clearPolicy`,
`streamSimple` and `provider`. `./selection` exports `digest`, JSON `pointer`,
`select` and decision types; `./costs` exports `estimateCost`, `taskCost` and nullable
estimate types. The actual Pi extension is declared in its `pi.extensions` manifest.

Pi owns policy and tools. The SDK has no Pi/BML dependency. Snapshot currencies must
match estimates, identifiers share one measurement/cost namespace per policy, and
missing costs/coverage remain unavailable. Numeric Pi display placeholders never
become qualification, estimates or budget evidence. Recorded-task cost filters are
not future spending enforcement. Preserve the package's documented cache/history,
accounting, unsupported-option and model-identity rejection behavior.
