# Provider ecosystem and execution boundaries

This is the current WP6 review of the installed implementation, not a catalog of
model qualifications. Plugin integration support, selected-model/runtime support,
and live verification are separate. Descriptors and scoped capability evidence
remain authoritative for execution negotiation; this document does not register
plugins or grant capabilities. No consumer dependency or production routing changed.

## Requirements and architecture findings

The existing five plugins already cover materially different execution paths.
BML uses embedded Transformers.js and compatible HTTP, with native Ollama support;
its bounded tool histories, reasoning telemetry, exact llama.cpp input accounting,
partial evidence and model cards are existing contracts. Their presence is not a
request to implement them again. The roadmap and prior architecture explicitly
identify Gemini as a missing hosted protocol. No additional WebLLM or Bedrock
consumer contract was found in the reviewed local ArcanAI, BML and AI Gateway
sources. Those integrations need a demonstrated consumer requirement before their
runtime/authentication dependencies are justified.

Required additions were a scoped GenerateContent path, public registration and
packaging, capability declaration, protocol fixtures in the shared conformance
suite, explicit continuation exclusions and updated evidence. Hosted-compatible
`reasoning` normalization was genuinely missing: the previous adapter accepted the
packet but ignored that field. Preserving signed continuation in generic messages
is still genuinely missing; silently fabricating it would violate existing contracts.

Retain the plugin architecture and canonical execution lifecycle. Extend its
existing boundaries: one new workspace for the distinct Google wire protocol and
one shared bounded SSE line-framing helper extracted from compatible HTTP. There
is no new transport dispatcher, provider-name switch in core, credential authority,
scoring framework, registry or lifecycle manager. All existing five providers and
public subpaths remain supported. The private framing implementation is removed
from compatible HTTP in favor of the shared helper; its error codes, cleanup and
line bounds remain covered by existing regressions. No capability is retired and
no migration of cards or historical evidence is required.

## Candidate review

“Fixture verified” below means adapter contract evidence, not authenticated service
compatibility. Read the [executed report](worklog/2026-12-14-provider-ecosystem.md)
for source digests and exact limits. Optional provider features are not defects.

| Candidate | Existing path and verified scope | WP6 decision / remaining limitation |
| --- | --- | --- |
| Ollama | Native `/api/chat` NDJSON, text/thinking, native call batches and receipt histories, usage, cancellation; shared fixtures | Retain. Live API availability/version observed; no model resident, so no new generation or implicit loading. Loading/unloading, embeddings and image protocol are not implemented by this adapter. |
| llama.cpp | Compatible Chat Completions plus explicit `/models`, `/props`, `/apply-template`, `/tokenize` helpers; prior controlled tool and reasoning live evidence | Retain common parser. Three bounded live local-fast observations cover text/cancel/recovery, not all models/builds or current tool capability. No speculative decoding, fitting or residency experiments. |
| LM Studio | Chat Completions subset through compatible HTTP | Reuse existing plugin; service not installed/verified here. LM Studio native stateful chat, loading and embeddings are separate unimplemented contracts. Do not point the Responses plugin at it and infer parity. |
| Transformers.js | Injected and owned embedded runtime, explicit profiles, disposal, limited image input, public exports and fixture tests | Retain. Fresh browser/WebGPU or hardware model execution not performed. Callback token observations are not exact prepared-input accounting. |
| WebLLM | No bundled plugin; browser engine uses an OpenAI-shaped JavaScript API, not the compatible HTTP transport | Defer pending consumer need. Engine-selected model can ignore request model; reload, interruption, worker ownership, WebGPU memory and disposal need actual contracts. Do not route its engine through the Transformers.js runtime port or claim HTTP compatibility verifies it. |
| OpenAI | Direct Responses SSE, text, summary reasoning, native calls, structured output, errors/cancellation; fixture verified | Retain. Stateless signed/encrypted reasoning-item replay is absent; existing guard rejects reasoning-plus-tool history. No authenticated live access or account provisioning. |
| Anthropic | Direct Messages SSE, text/thinking/native tools, native schema subset, errors/cancellation; fixture verified | Retain. Thinking signature/redacted-block continuation is absent; reasoning-plus-tool history rejects before dispatch. Version-specific sampling restrictions retained. |
| Gemini | New `@arcanai/plugin-gemini`: GenerateContent text SSE, system/user inputs, thought summaries, reported usage, JSON/schema subset | Add scoped missing protocol. Stateless fresh text requests only; tools, assistant replay, images, Interactions, token-count API and session lifecycle explicitly unsupported. Native output is provider-requested and locally validated, not semantic truth. No authenticated live verification. |
| OpenRouter | Compatible Chat Completions subset, host-selected base URL/credential/model | Reuse parser. Added separate `delta.reasoning` normalization and ambiguity checks. Nonempty `reasoning_details` explicitly fails: signed/encrypted continuation cannot be reconstructed. No provider-routing options, model substitution, fallback or live compatibility claimed. |
| AWS Bedrock | No bundled plugin | Defer pending consumer requirement and authorized account/region/model. Converse, event streams, IAM/SigV4 or bearer authentication, model permissions and reasoning blocks are distinct contracts; no raw Anthropic-over-Bedrock claim. No AWS dependency/credentials introduced. |

## Embedding-provider requirements

The [source-backed embedding assessment](EMBEDDING-REQUIREMENTS.md) reviews
current AI Gateway, Taro and BML contracts. Embedding execution is deferred: the
capability vocabulary exists, but no reviewed consumer requires a vector operation.
Descriptors remain unsupported, and consumer ranking/index/authorization ownership
remains separate from any future SDK provider execution.

## Gemini registration and configuration

```js
import { createArcanAI } from 'arcanai';
import { geminiGenerateContentPlugin } from 'arcanai/plugins/gemini';

// Run in a trusted host, after independently authorizing API access and cost.
const engine = createArcanAI('off');
const plugin = geminiGenerateContentPlugin({ apiKey: process.env.GEMINI_API_KEY });
engine.register({ id: 'google', plugin });
const card = { schemaVersion: '1.0', id: 'google-text', execution: {
  plugin: plugin.id, instance: 'google', model: 'OPERATOR_SELECTED_MODEL',
  options: { maxTokens: 256 },
} };
const capabilities = engine.capabilities(card); // no I/O; conditional features remain unknown
const result = await engine.generate({ card,
  messages: [{ role: 'system', content: 'Answer concisely.' },
    { role: 'user', content: 'Explain what a dependency is.' }],
  requiredCapabilities: ['text', 'streaming'],
  timers: { totalMs: 60000, idleMs: 20000 },
});
```

Replace the model placeholder with an authorized GenerateContent model identifier;
no model list is hard-coded or silently substituted. API key and optional trusted
HTTPS API root are host configuration, never execution-card fields. Requests use
`x-goog-api-key`, no key in the URL, and reject redirects. Browsers must not bundle
provider credentials; a trusted host/gateway owns access. An API key is an
operator-configured prerequisite for this optional plugin; absence fails visibly
at construction. No paid call or new credential was required for verification.

Only `thinkingConfig` is accepted in `providerOptions`. It supports the documented
`includeThoughts`, `thinkingBudget` (integer >= -1) or `thinkingLevel` enumeration;
conflicting budget/level, unknown keys and malformed values fail before dispatch.
Support varies by model: the provider remains authoritative for model-specific
ranges; no silent disabling is allowed. Common temperature/topP/maxTokens map to
GenerateContent names. Hosts can constrain their validity with scoped evidence.

The WP4 `structuredOutput` request is unchanged. `native-json` requests
`application/json`; `native-schema` additionally sends `responseJsonSchema`.
Portable schema validation runs first. The supported provider keyword subset is
reviewed data in `plugins/gemini/src/structured-output-policy.json`; other keywords
fail explicitly rather than being stripped. Prompted JSON does not set native
format fields. Do not combine portable and provider-native format configuration.
Native modes still require model/runtime positive evidence under existing core
negotiation. A supported transport does not establish every model enforces schemas.
Local shape validation does not establish factual correctness or tool authorization.

System messages must precede user inputs. Developer roles, assistant history,
tool receipts/calls and nontext content fail; they cannot be faithfully represented
by this adapter's stateless scope. Thinking signatures are not replayable content
and are deliberately excluded from public results. Returned function calls or
unknown nontext parts fail explicitly. Arbitrary provider options cannot bypass
these exclusions. A host needing multi-turn signed state must use a future
reviewed continuation contract, not flatten thoughts into answer text or forge
signatures. No tools are executed by this plugin.

`thought: true` text becomes a reasoning event; ordinary text becomes a visible
event. `captureReasoning:false` retains the established privacy control. Reported
`thoughtsTokenCount` and text-only `candidatesTokenCount` remain separate; aggregate
generated tokens are their sum **only when both are explicitly reported**. Missing
counts are unavailable, not zero. Prompt/cached/total usage is reported separately.
`MAX_TOKENS` yields incomplete output, provider refusals remain refused, missing
terminal reasons fail, and unrecognized finish reasons remain incomplete. Observed
`modelVersion` is metadata, not independently verified deployment identity.

The shared supervisor owns idle/total deadlines, cancellation, output ceilings and
partial text/reasoning; the adapter releases its streaming reader in `finally`.
No provider sessions/models are loaded, unloaded or disposed by this HTTP path.
Host applications own concurrency and residency. Exact context counting is not
implemented for Gemini; hosts must not claim llama.cpp accounting applies to it.

## Verification and opt-in reproduction

```sh
npm ci
npm test
npm run conformance -- --output .artifacts/wp6-conformance
# Explicit loopback service only; three requests of at most 64 output tokens.
node scripts/verify-ecosystem-local.mjs \
  --endpoint http://127.0.0.1:8080/v1/ --model local-fast \
  --output .artifacts/new-local-smoke.json
```

Conformance remains the public capability-aware suite. Gemini-inapplicable tool
cases are `unsupported`; the shared fixture requiring a literal refusal sentence
is `not-applicable` because GenerateContent provides a refusal classification.
Separate protocol tests verify its actual refusal contract. Hosted live calls
require explicit operator authorization and are not part of `npm test` or discovery.
The optional local smoke is a Linux Mini diagnostic requiring `/proc`, hwmon and
user systemd status access. It records exact helper input counts, reservation, timing, observed
metadata and before/after host/process samples; it never executes tools or changes
services. Raw reports use exclusive file creation. It does not establish sustained
load safety, statistical reliability or model qualification.

## Protocol sources reviewed 2026-12-14

These establish protocol requirements, not proof of deployed compatibility:

- [Ollama chat](https://docs.ollama.com/api/chat): native messages, format, tools and usage.
- [llama.cpp server](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md): compatible subset and runtime helpers are build-dependent.
- [LM Studio compatibility](https://lmstudio.ai/docs/developer/openai-compat): multiple named API surfaces have distinct contracts.
- [Transformers.js](https://huggingface.co/docs/transformers.js/index): embedded model execution and backend differences.
- [WebLLM engine](https://webllm.mlc.ai/docs/user/basic_usage.html): explicit engine creation/reload and model selection outside requests.
- [OpenAI reasoning](https://developers.openai.com/api/docs/guides/reasoning): reasoning items and continuation obligations.
- [Anthropic thinking](https://platform.claude.com/docs/en/build-with-claude/extended-thinking): signed thinking/tool workflows.
- [GenerateContent reference](https://aistudio.google.com/api-reference/generate-content), [structured outputs](https://aistudio.google.com/docs/structured-output) and [thought signatures](https://docs.cloud.google.com/gemini/platform/models/capabilities/thinking/thought-signatures): GenerateContent and Interactions are different APIs; required signatures cannot be fabricated.
- [OpenRouter reasoning](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens): reasoning text and structured continuation details are distinct fields.
- [Bedrock Converse](https://docs.aws.amazon.com/bedrock/latest/userguide/conversation-inference.html) and [API keys](https://docs.aws.amazon.com/bedrock/latest/userguide/api-keys.html): native API and explicit authorization choices.
