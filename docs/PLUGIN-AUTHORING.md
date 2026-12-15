# Plugin authoring and conformance

ArcanAI plugins normalize one model invocation. They do not execute returned tools,
authorize calls, route work, retry through models or qualify model behavior. The
[public types](../src/types.ts) and [reference plugin](../examples/plugins/reference-plugin.mjs)
are the implemented contract; old manifest-rich sketches are not requirements.

## Required and optional interfaces

Implement a stable `ModelPlugin.id` and either `stream(request, context)` or
`execute(request, context)`. Prefer the canonical async stream for incremental text,
reasoning or native calls. Execute-only plugins return text/usage/evidence and are
adapted through that same lifecycle; they do not provide incremental delivery.
Do not implement two divergent generation engines to support both public methods.

Optional `descriptor` declares finite integration features and accepted common
sampling controls. Optional `start`/`stop` are host-invoked hooks: `register()` does
not call them or contact a provider. Owned Transformers runtimes expose a separate
loader/dispose handle. Hosts must cancel/drain execution before disposal and call
cleanup in `finally`; core does not manage machine-wide model residency.

`PluginExecutionRequest` contains model, ordered messages, merged common options
and validated JSON provider options. Configuration precedence is instance defaults,
card, request, subject to host ceilings. Provider-specific configuration validation
belongs to the plugin. Required options must fail explicitly when unsupported;
never silently drop images, tools, reasoning control or output constraints.

`PluginExecutionContext` supplies the invocation ID, abort signal and bounded
observational logger. Never put keys, authorization headers or raw credential-bearing
transport data in errors/logs. Core cannot sandbox trusted in-process plugin code
or sanitize arbitrary third-party plugin text. Built-in HTTP adapters redact known
configured credentials; bounded payload capture is explicitly opt-in.

## Public registration and invocation

The working example uses only public imports:

```js
import { createArcanAI } from 'arcanai';
import { referencePlugin } from './examples/plugins/reference-plugin.mjs';
const plugin = referencePlugin();
const engine = createArcanAI('off');
engine.register({ id: 'local', plugin });
const card = { schemaVersion: '1.0', id: 'example', execution: {
  plugin: plugin.id, instance: 'local', model: 'deterministic-fixture',
  options: { maxTokens: 32 }
} };
const discovery = engine.capabilities(card); // no network/model loading
const result = await engine.generate({ card, messages: [
  { role: 'user', content: 'Hello' }
], requiredCapabilities: ['text', 'streaming'] });
```

From this repository, run the complete invocation and conformance example:

```sh
npm ci
npm run build
node examples/plugins/verify-reference.mjs
npm run conformance -- --output .artifacts/conformance
```

Plugins are explicitly imported and registered by a trusted host. A card never
imports a module, scans packages, installs dependencies or auto-activates code.
The six bundled plugin workspaces share the Git package distribution. Their
internal references to core's built output are shipped with that package; external
plugin authors use `arcanai` exports, not internal file paths.

## Feature discovery and provenance

`engine.capabilities(card, optionalInstance)` returns an independent snapshot of:

- plugin integration support and effective selected execution support, each
  `supported`, `unsupported` or `unknown`;
- plugin/legacy host declarations, model claims and model-bound runtime observations;
- distinct advertised model context, allocated runtime context, output limit and
  concurrency observations.

Descriptors use `schemaVersion: "1"`, `features` keyed by the exported finite
`CAPABILITY_NAMES`, and optional `samplingControls` (`temperature`, `topP`,
`maxTokens`). Missing features are unknown. Built-in descriptors live beside each
plugin's source as JSON; they describe implemented transport paths, not every model
behind the endpoint. An execute-only plugin must not claim incremental streaming.
Prompted tool parsing is not native tool-call support.

Optional `execution.capabilities` on a card contains **model-scoped** evidence.
An instance's `capabilityEvidence` contains model-bound observations. Each evidence
object identifies `schemaVersion`, `scope`, `source`, `model`, optional `features`,
`limits`, `samplingControls` and `reference`. Sources distinguish `model-declared`,
`provider-advertised`, `runtime-observed` and `conformance-verified`; the last
requires an inspectable report reference. This is an attribution contract, not
cryptographic attestation. Hosts are responsible for freshness and honest sources.

For conditional features (images, reasoning, native tools/continuation, native JSON
and structured output), plugin support alone leaves effective support unknown.
Both model and runtime positive claims are required; any applicable denial vetoes
support and explicit unknown evidence prevents promotion. Counting, inspection and lifecycle helpers additionally require selected-runtime
evidence. Integration support means the module implements a helper, not that every
compatible endpoint supports it or that core automatically invokes it. Other adapter operations
can be supported at the integration level without probing a model. Evidence for a
different model is never used. Runtime observations do not establish independently
verified deployment identity or BML qualification.

The original four requirements (`text`, `image`, `streaming`, `toolCalls`) retain
their adapter-level contract for compatibility. Additional names use effective
support. Consumers needing model/runtime certainty must inspect effective support
rather than treat the legacy flags as proof. Required unknown or unsupported
features return `UNSUPPORTED_CAPABILITY` before dispatch. No fallback is implicit;
optional features are queried first and any fallback must be explicitly selected
by the host. Some combinations need additional provider state: Responses reasoning
items and Anthropic thinking signatures cannot currently be replayed. Those
adapters reject explicit reasoning-enabled tool continuation rather than omit it.

A provider can implement JSON-schema option transport while its selected endpoint
or model remains unknown. WP1's JSON checks establish serialization, not runtime
enforcement or validated output. Canonical structured-output interoperability is
[Work Package 4](DEVELOPMENT-ROADMAP.md).

## Resources and exact context accounting

The instance owns mandatory host ceilings. Requests may tighten them; cards and
request options cannot widen them. Captured visible text, reasoning, streamed tool
arguments, assembled arguments, calls and diagnostics have bounded retention.
These are SDK capture limits, not limits on an independently managed model server.
Concurrency metadata is an observation; it does not add a host scheduler. The
Transformers instance separately enforces its existing single-execution guard.

A host using exact provider preparation may pass
`context: { preparedInputTokens, reservedOutputTokens }`. The reservation must equal
effective `maxTokens`; input plus reservation must fit the observed allocated
runtime context and any known advertised model ceiling. Unknown allocation fails
this explicit contract. Counts are caller-supplied exact observations, not SDK
estimates or independent attestation. llama.cpp hosts can reuse
`countLlamaCppInputTokens()` and `inspectOpenAICompatibleRuntime()` from the existing
public compatible-provider subpath. They share the generation serializer; helper
preflight time is outside SDK request-preparation timing. No truncation or budget
reduction is performed. Host-supplied observations must match the active deployment.

## Normalized events and results

Preserve roles, ordering, original native call IDs/names/arguments and associated
receipts. `validateToolHistory()` is a public association check, not authorization.
A call batch does not authorize its calls. Where a protocol lacks IDs, synthesize
collision-free IDs and distinguish this convention from provider-originated IDs.
The Ollama adapter preserves supplied IDs and synthesizes only missing ones.

Stream text, reasoning and tool fragments separately. Emit assembled `tool-call`
only for valid complete JSON objects. Stable ordering follows provider output
indices where available. Completed tool proposals cannot reuse identifiers from
supplied history. The host owns tool execution and receipts. Preserve visible text
alongside native calls; never concatenate reasoning into the visible answer.

Emit exactly one final plugin `completed` event. End-of-stream without completion
fails; events after completion fail before the public terminal outcome. Some
protocols explicitly terminate their transport before closing the socket; adapters
may close the owned reader once that protocol terminal is reached. Public core
still yields exactly one `completed` or `failed` outcome. Provider output-limit
completion is a termination reason, not model correctness. Responses incomplete
outputs retain their provider reason, visible/reasoning prefix and reported usage;
incomplete function fragments are not executable calls.

`timing` capability metadata describes provider processing-time reporting; SDK
request/event offsets remain independently available. `usage` means some reported
usage is available, not that every token split exists. Usage contains only reported/observed token counts. Do not label words or characters
as exact tokens, infer missing reasoning/visible splits, or equate visible first
answer with first generated token. SDK timing fields distinguish preparation,
first reasoning/visible/tool observations, provider completion and request-inclusive
latency. Provider prompt/generation timing stays in its own optional fields.
Reasoning summaries are reported reasoning, not unrestricted private traces.
`captureReasoning:false` omits retained reasoning text; stream observers still
receive events and are responsible for controlling user exposure.

## Failure, cancellation and cleanup

Propagate abort signals to transport/runtime. Release readers, listeners, temporary
buffers and owned resources on success, failure, cancellation and consumer closure.
Core supervises idle and total deadlines without claiming a noncooperative remote
operation stopped. A dropped connection or cancelled HTTP request can leave remote
completion ambiguous; no automatic retries are performed. Verify a subsequent
request after cancellation, malformed output and resource failures once the owned
runtime has drained. Transformers callbacks are a runtime port, not an OS sandbox.

Use safe uppercase error codes. Additive `category`, `httpStatus` and `retryable`
fields are included when evidence supports them. HTTP authentication, authorization,
rate limits and unavailable services are distinct. Unknown transport failures do
not invent retryability or completion state. `retryable:true` is descriptive and
never authorization to resubmit. Optional `PluginFailureEvidence` retains known
usage/timing/termination/diagnostic observations; core preserves already emitted
prefixes and completed calls even when another fragment fails. Never serialize an
Error object or request headers as evidence. Missing usage stays unavailable.

## Reusable conformance suite

Import `runPluginConformance` and `conformanceCases` from `arcanai/conformance`.
The suite uses a reviewed finite [case manifest](../src/conformance/cases.json).
A harness identifies plugin/model/environment/evidence level and binds each case
to an explicitly configured `PluginInstance`, optional provider options, transport
verification, bounded settling and disposal. Assertions and report semantics are
shared; protocol fixture bindings translate reviewed exchanges rather than create
another framework. See [built-in bindings](../scripts/conformance/drivers.mjs).

`caseIds` explicitly selects a subset. Missing or unknown capabilities are not
silently passed; unsupported, not evaluated, blocked and not applicable remain
distinct. Provider-specific unsupported protocols are not defects. The embedded
runtime has no HTTP status/framing tests; its loading/disposal obligations also
have dedicated controlled-SDK tests. Harness cleanup runs even when a check fails.

Reports identify suite revision, plugin, model, environment and evidence level:
`deterministic-contract`, `provider-integration` or `live-provider`. Each check is
`passed`, `failed`, `unsupported`, `not-evaluated`, `blocked` or `not-applicable`.
Normalized observations record applicable usage, event kinds and timing availability.
They are not model capability catalogs. Reproduce the fixture reports with:

```sh
npm run conformance -- --output .artifacts/conformance
npm run conformance -- --protocol compatible --output .artifacts/compatible
```

Run `npm test` for the full core, plugin, conformance and public-import boundary.
The reference example is deterministic and never invokes a real service. HTTP
fixtures do not establish live hosted compatibility. No paid requests or credentials
are necessary for tests. Live smoke is explicitly operator-run:

```sh
node scripts/verify-local-provider.mjs --profile /path/to/runtime-profile.json --output /path/to/new-report.json
```

That command requires an already running authorized loopback llama.cpp deployment,
checks its observed context, uses existing exact preparation, retains partial
observations and exercises cancellation, recovery, native calls/receipts and
reasoning when emitted. It does not start/stop services or execute tools. Use the
host's operational guards; Mini verification reused BML's established sequential
operator, memory/thermal guards and restoration conventions. See the
[engineering report](worklog/2026-12-13-provider-conformance.md) for actual live
conditions, applicability and limitations.

## Structured responses

Plugins may accept the public `PluginExecutionRequest.structuredOutput` contract. Map native formats at the provider boundary, reject ambiguous raw format options and preserve constraints. Report normalized `outputStatus` only when the protocol establishes it; emit `refusal-delta` separately where exposed. Run provider conformance v2. [Structured output contracts](STRUCTURED-OUTPUT.md) describe the portable subset and limitations. Built-in plugins retain the repository’s existing relative distribution bridge; externally packaged plugins use declared public ArcanAI dependencies.

## Provider ecosystem boundaries

See [the current provider matrix](PROVIDER-ECOSYSTEM.md) before adding a plugin.
Reuse compatible HTTP for verified compatible endpoint subsets. Gemini
GenerateContent has a separate wire protocol and a deliberately stateless text
contract. Its public registration example and fail-before-dispatch exclusions are
documented there. WebLLM engine resources and AWS credentials/region/permissions
require separately justified integrations; they are not inferred from API names.
