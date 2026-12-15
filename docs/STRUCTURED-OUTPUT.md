# Structured output interoperability

ArcanAI normalizes one generation. It can request native JSON/schema constraints
or record explicitly prompted JSON, and validate the returned visible value. It
does not establish factual correctness, authorize tools, repair output, retry,
route to another model or apply knowledge changes.

## Request and result

`GenerateRequest.structuredOutput` selects exactly one mode:

| Mode | Provider action | Local assessment |
| --- | --- | --- |
| `prompted-json` | No format parameter or prompt mutation; caller supplies its instructions | Strict JSON parse, optional schema validation |
| `native-json` | Native JSON-object mode | Object parse, optional schema validation |
| `native-schema` | Native schema request with required constraints | JSON parse and the same local schema validation |

`schema` is required for `native-schema`, optional for the other modes. `name` is
optional only for native-schema (default `result`). There is no `auto` mode and
no implicit fallback. An unsupported or unknown required native capability fails
before inference. Changing to prompted mode is an explicit new caller decision,
not an adapter retry or silent downgrade.

```ts
const result = await sdk.generate({
  card, messages, structuredOutput: {
    mode: "native-schema",
    schema: {
      type: "object",
      properties: { summary: { type: "string" } },
      required: ["summary"], additionalProperties: false
    }
  }
});
if (result.status === "success" && result.structuredOutput?.status === "valid") {
  const value = result.structuredOutput.value;
  // Structure is validated. Domain correctness and authorization still belong to the host.
}
```

Native execution also requires plugin integration support and model-bound model
and runtime capability evidence through the existing discovery mechanism. A plugin
supporting schema serialization does not establish support for every model/server.
Registration and discovery perform no automatic inference/probing. Unknown remains
unknown. The opt-in live script uses explicit target declarations and records its
observed verification separately; declarations do not become pre-verified claims.

`GenerateResult.status` describes execution. Successful inference may have invalid
structured output. Read `structuredOutput.status`, not only execution success:

- `valid`: completed JSON satisfies the selected validation contract; `value` exists.
- `invalid-json`: malformed, fenced or extra-prose JSON, or output outside bounded JSON limits.
- `schema-mismatch`: JSON parses but does not satisfy the schema/object contract.
- `incomplete`: provider reports an output/context limit or other incomplete output;
  even a syntactically closed prefix is not released as a validated value.
- `refused`: provider refusal information takes precedence over schema expectations.
- `tool-call`: a tool continuation is pending, not a terminal structured answer.
- `completion-unverified`: the plugin has not established completed output.
- `not-evaluated`: execution failed, was cancelled, timed out or was unavailable;
  inspect the existing execution error/status. Missing evidence is not a failed schema score.

The result retains the effective mode and original schema snapshot. `enforcement`
is `prompted` or `provider-requested`; **provider-requested does not attest that a
server actually constrained decoding**. Local validity and observed live runtime
behavior are separate evidence. A valid shape can contain incorrect facts.
Validation does not infer missing reasoning/visible token splits or merge reasoning
into the answer. Raw visible text, reasoning controls, refusal evidence, usage,
provider finish reasons and partial prefixes remain available under existing bounds.

`validationMs` measures SDK-local parsing/assessment when performed. Request-inclusive
`timings.totalMs` includes that assessment; provider completion/generation and first
reasoning/visible/tool event times retain their original boundaries. A late visible
answer is not the first generated token. Stream deltas are provisional; consumers
must wait for the terminal assessment before using `value` as validated data.

## Definition, versions and compatibility

Persistent execution-card defaults use schema version **1.1**:

```json
{
  "schemaVersion": "1.1", "id": "summary",
  "execution": {
    "plugin": "@arcanai/plugin-openai-compatible", "instance": "local",
    "model": "operator-selected-model",
    "structuredOutput": {
      "mode": "native-schema",
      "schema": {
        "type": "object", "properties": {"summary": {"type": "string"}},
        "required": ["summary"], "additionalProperties": false
      }
    }
  }
}
```

Older SDKs reject 1.1 instead of silently dropping a required format. Version 1.0
cards remain compatible but cannot carry new structured defaults. Version 1.1 also
rejects unknown card/execution keys. An explicit per-request contract overrides a
card default; it cannot bypass host resource limits or capability denials.

Provider-native `providerOptions` remain a maintained protocol-specific public
path for existing consumers and features outside the portable subset. They do not
automatically receive the new portable validation assessment. Combining the new
contract with a raw native format field fails `OPTION_CONFLICT`; one invocation
has one format authority. Nothing silently rewrites existing raw provider options.
No public legacy path was retired or hidden behind another dispatcher.

## Dialect and bounds

The authoritative finite request/subset schema is
[`request.schema.json`](../src/structured-output/request.schema.json), with bounds
in [`policy.json`](../src/structured-output/policy.json). It is a subset of JSON
Schema 2020-12, validated with pinned Ajv 8.20.0. It supports explicit primitive/
nullable types, object properties/required fields, arrays/items, primitive enum/
const, anyOf and bounded numeric/string/array constraints. Native portable schemas
require an object root, closed objects and every declared property required; use
nullable values for optional content. Different schema instances need no code edit.

Regex, remote/local references, custom keywords, defaults, coercion, mutation and
arbitrary code are not supported by this portable contract. Reserved prototype-related property names are rejected at the JSON boundary. Schemas are bounded to
128 KiB, depth 24 and 8192 values; output JSON traversal is also bounded. Schema
errors fail before dispatch. Error summaries omit instance values and are capped.
Validators are removed from Ajv's dynamic schema cache after compilation; repeated
user schemas do not accumulate an unbounded cache.

Validation is lazy: ordinary text-only imports/generations do not compile schemas.
Dynamic schema compilation requires JavaScript code generation permitted by the
host environment (for example an applicable browser CSP). If unavailable, the
structured request fails visibly; there is no unvalidated fallback. Node and
browser consumers must provision that optional capability when using this feature.
This requirement does not authorize arbitrary code in cards.

## Provider boundaries

| Integration | Native JSON | Native schema | New normalized behavior |
| --- | --- | --- | --- |
| Compatible Chat Completions | `response_format.type=json_object` | `response_format.json_schema` with strict true | Explicit refusal deltas; known stop/length/filter outcomes |
| OpenAI Responses | `text.format.type=json_object` | `text.format` json_schema with strict true | Refusal deltas and incomplete status distinct |
| Ollama local chat | `format="json"` | `format` schema object | Known done reasons; no invented refusal field |
| Anthropic Messages | Unsupported by this adapter | `output_config.format` | Schema serialization and refusal/limit stop reasons |
| Gemini GenerateContent | `responseMimeType=application/json` | `responseJsonSchema` keyword subset | Thought summaries separate; limits/refusals distinct; assistant/tool replay unsupported |
| Transformers.js | No native guarantee | No native guarantee | Prompted text remains possible; existing unknown termination does not become verified completion |

Messages rejects its documented unsupported numeric/string/array constraints
rather than removing them or moving them into prompts. Other endpoint-specific
schema errors remain provider errors with no retry/downgrade. Enum casing is not
coerced to make output pass. Capability support still depends on the selected
model/runtime, protocol version and tested schema subset.

Protocol references reviewed for this work:
[OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs),
[Ollama structured outputs](https://docs.ollama.com/capabilities/structured-outputs),
[Anthropic structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs),
and the installed llama.cpp `42db93ea2bf0b25015d3daa2013a007dd565610b`
[server documentation](https://github.com/ggml-org/llama.cpp/blob/42db93ea2bf0b25015d3daa2013a007dd565610b/tools/server/README.md).
No hosted/paid endpoint was contacted. Protocol fixtures establish normalization,
not live hosted compatibility or universal decoding enforcement.

## Verification and BML interpretation

Provider conformance revision v2 exercises native serialization, schema mismatch,
invalid JSON, incomplete output and refusals through the existing shared suite.
Tests also cover negotiation, retained text/usage, recovery, schema bounds, option conflicts and versioned cards. The public helper API
supports external plugin authors without a second schema/scoring engine.

The opt-in loopback-only live script is:

```sh
npm run build
node scripts/structured-output-live.mjs http://127.0.0.1:8084/v1/ MODEL NEW_REPORT.json
```

The operator owns runtime readiness, guards and teardown. The schema-only random
nonce control deliberately contradicts the visible prompt: it tests an installed
runtime's native constraint path, not model knowledge. Prompted JSON validity is
an observed model behavior, not a guaranteed conformance outcome. Retained evidence
and service restoration are in [verification/structured-output](verification/structured-output).

BML PR39 showed JSON-plus-rationale zeroes alongside substantive evidence/update
failures. The targeted follow-up must retain the same source test revisions,
semantic scorers, prompts, budget and runtime conditions; schemas describe public
shape only and must not encode correct answers/source IDs as forced choices.
Structure validity and semantic scores remain independent. There is no reason to
repeat the full 64-case campaign or grant authority from a schema-valid response.
