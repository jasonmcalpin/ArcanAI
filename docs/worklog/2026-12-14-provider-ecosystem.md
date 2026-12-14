# WP6 — Provider ecosystem expansion

Implemented against ArcanAI merged main `e80e1f9e178eeb60ee2b119bf68e79b3c279c923`
and BML merged main `16fd144bd68c08d8646ec816c3011ca22efbaa4a`.
[ArcanAI PR33](https://github.com/jasonmcalpin/ArcanAI/pull/33) is for review and is not automatically merged. WP7 was not begun.

## Prerequisites and authority

Refreshed both remotes. BML PR41 already contained WP5; no WP5 implementation or
evaluation was repeated. BML PR21's exact head `ee961786` passed verify run
[49229996700](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49229996700)
and was merged as `16fd144`. ArcanAI PR32's exact head `ccf41f44` passed CI run
[49222412713](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49222412713)
and was merged as `e80e1f9`. Both post-merge checks passed before WP6 implementation:
[BML 49298257780](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49298257780),
[ArcanAI 49298300337](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49298300337).

Reviewed current project instructions and engineering-guidelines main `19ae350`,
including requirements, architecture, refactoring, regression and verification
skills and the definition-versus-execution principles. Reviewed retirement guidance;
no provider/public capability was retired. The roadmap remains authoritative.
The [current ecosystem review](../PROVIDER-ECOSYSTEM.md) records requirements,
architectural decisions, operational prerequisites and official protocol sources.
The original WP1 inventory/evidence remains historical and links to current scope.

## Outcome and ownership

Existing functionality confirmed: five registered plugin paths, tri-state scoped
capability negotiation, exact llama.cpp preparation, native tool histories,
reasoning streams, structured validation, bounded supervision, errors/recovery and
public imports. There is no second inference, scoring or conformance engine.

New capability: sixth public plugin `arcanai/plugins/gemini`, explicitly registered
by the trusted host. Its GenerateContent path supports fresh text SSE requests,
system/user inputs, separate reported thought summaries, reported usage and model
version, thinking controls, native JSON/schema subset, refusal/incomplete outcomes,
cancellation, prefix/usage preservation and recovery. It does not implement tools,
assistant replay, Interactions, images, countTokens, loading or signed continuation.
These restrictions fail explicitly. They are not claims about Google's full API.

Confirmed defect corrected: compatible HTTP previously ignored `delta.reasoning`
and opaque `reasoning_details`. Hosted reasoning text now normalizes separately
from visible text; equal aliases are not duplicated; conflicting aliases and
unpreservable continuation details fail explicitly. The two new regression tests
were run against the pre-change adapter source transpiled from merged `e80e1f9`:
one failed because reasoning was undefined, the other because opaque state was
silently accepted as success. [Baseline log](../conformance/wp6-2026-12-14/before-regression.log)
contains these intended assertion failures. The patched tests pass.

Bounded restructuring: compatible HTTP and Gemini share its existing bounded SSE
line framer under `src/providers/sse.ts`; provider wire parsing remains plugin-owned.
Existing compatible error codes/evidence wrapping and reader cleanup remain tested.
Schema policies and capability declarations remain data-owned at established boundaries.
No arbitrary executable cards, dynamic provider loading or model-name branches.

No BML dependency change is required: the established consumers remain compatible
and do not require the optional Gemini path. BML stays pinned to its approved
`1f8023b2` dependency. A later consumer adoption needs an approved merged SDK pin
and its own integration review; this PR does not silently upgrade any consumer.

## Executed verification

Raw verification is under [wp6-2026-12-14](../conformance/wp6-2026-12-14/).

- `npm test`: **153 passed**, zero failed, cancelled or skipped; includes core,
  schemas, public exports, six shared conformance bindings, provider regressions,
  legacy live-evidence replay and Gemini positive/negative contracts.
  [Full log](../conformance/wp6-2026-12-14/node-test.log).
- `node scripts/provider-conformance.mjs --output docs/conformance/wp6-2026-12-14/final-deterministic`:
  **207 passed**, 72 unsupported, 8 not evaluated, 13 not applicable; no failed or
  blocked checks across 300 recorded checks. Per-plugin outcomes follow below.
- Repeated the report generation into `.artifacts/wp6-reproduce`; `diff -r` against
  final deterministic reports returned **0**, proving byte-identical projection
  under the same recorded environment. No historical reports were rewritten.
- `npm pack --dry-run --json`: package includes Gemini JS/declarations/descriptor/
  schema policy and shared SSE JS/declarations. All six public plugin subpaths
  resolve in consumer-import tests. Node/workspace builds pass.
- BML candidate overlay, **21 tests across three files passed**:
  `arcanaiExecution`, `arcanaiCardBridge`, `externalRuntimeClient`; covers fixture
  tool batches/history, reasoning, accounting, failures and recovery under the
  existing semantic contracts. [Log](../conformance/wp6-2026-12-14/bml-compatibility.log).
  Temporary Vite exact aliases selected candidate core and existing plugins; BML's
  pin, source, cards, plans, scorers and raw evidence were not changed.
- Browser production bundle through those candidate aliases passed:
  `node node_modules/vite/bin/vite.js build --config .artifacts/wp6/compat.vite.config.ts --outDir .artifacts/wp6/browser-build`.
  [Log](../conformance/wp6-2026-12-14/bml-browser-build.log). Existing large chunk
  advisory remains; this is bundling evidence, not fresh WebGPU model inference.
- `git diff --check` passed. Historical tracked conformance data and BML raw
  benchmark artifacts remain unchanged. No complete model campaign was rerun.

| Plugin fixture | Passed | Unsupported | Not evaluated | Not applicable |
| --- | ---: | ---: | ---: | ---: |
| Gemini GenerateContent | 31 | 18 | 0 | 1 |
| Compatible Chat Completions | 42 | 5 | 3 | 0 |
| OpenAI Responses | 42 | 8 | 0 | 0 |
| Anthropic Messages | 41 | 9 | 0 | 0 |
| Ollama | 41 | 8 | 0 | 1 |
| Transformers.js | 10 | 24 | 5 | 11 |

Gemini tool conformance is unsupported by design. The common literal-refusal-text
fixture is inapplicable; its provider classification is verified by separate tests.
Simulated protocol exchanges do not establish authenticated compatibility or model
behavior. Reports retain suite revision `provider-conformance-v2`; no existing
assertion/scoring meaning changed merely to add a binding.

## Limited live observations and operational state

[Final-source report](../conformance/wp6-2026-12-14/final-live-local-fast.json)
records source digest
`933ebb6e1e916cd095ff05698408c4c0a891cd570d59c1270126b645aaa30b06`
and dependency lock digest
`3e6159def4c11ac89b5c343e84f4de7e952c1b301b063137ae699bd0f3b93167`.
It observes localhost:8080, alias local-fast, llama.cpp `b10517-dc72703fc`,
16384 allocated context, four slots, Q4_K medium metadata. This is observed runtime
metadata, not independently verified deployment identity. The earlier development
smoke and deterministic reports are retained separately, not treated as extra
independent model evidence.

Three serial requests, each reserving at most 64 output tokens, passed text,
cancellation and subsequent generation recovery. Prepared inputs were 16/23/16
server-template/tokenizer tokens; request-inclusive SDK times were approximately
462/185/229 ms and separate preflight 6.3/6.3/6.4 ms. These are single integration
observations under production deployment conditions, **not** comparable controlled
latency benchmarks, repeatability studies or model quality scores.

Before/after snapshots retain `/proc` memory, swap counters, SSD counters,
process status and hwmon temperatures. Available host memory was 23.87/23.56
million KiB; maximum sampled sensor temperature 48.0/49.125 C. These two samples
cannot establish peak consumption or sustained-load safety. Lifetime process
high-water marks and aggregate system counters are not isolated inference costs.
Production PIDs 1272 (llama-server) and 1395 (Ollama) and their argv match;
qwen4-mini, bml-mini-eval, bml-knowledge-curation and arcanai-structured-probe remained
inactive. No models/services were installed, restarted, reconfigured or left running
experimentally. AI Gateway, Taro, Cloudflare and routing were untouched.

[Read-only Ollama observations](../conformance/wp6-2026-12-14/ollama-availability.json) found API version 0.5.12 and no resident models;
no inference was dispatched and no weights loaded. No hosted endpoint was called,
no keys were requested or inspected and no paid API cost was incurred.

## Remaining limitations and next package

Gemini's stateless text path deliberately leaves provider-signed multi-turn state
unimplemented. OpenAI/Anthropic existing reasoning-tool continuation restrictions
remain; OpenRouter opaque reasoning details now reject instead of disappearing.
A future continuation contract needs exact provider-origin state ownership,
model/session binding, lifecycle, bounded evidence/privacy and replay tests before
those agent paths can be claimed. No fabricated signatures or visible-answer
concatenation can substitute for that work.

LM Studio/OpenRouter hosted compatibility remains endpoint/model/version-specific
and unverified live here. WebLLM requires an actual browser engine consumer and
resource contract; Bedrock requires consumer needs, region/model authorization and
native authentication/streaming ownership. Both are consciously deferred, not
misclassified as defective providers. No fresh Mac/WebGPU or sustained model
hardware acceptance is claimed. Package remains unpublished and version 0.0.0;
source digests identify candidate implementation evidence.

WP6's scoped delivery is complete for review. WP7 software engineering and agent
execution gauntlets is next in the authoritative roadmap and was not begun.

## PR33 review follow-up

The [installation correction](../verification/wp6-review-followup-2026-12-14.md)
and [embedding requirement assessment](../EMBEDDING-REQUIREMENTS.md) address the
two outstanding review requirements after `2f27e546`. Prior protocol and live
evidence above is retained with its original source identity, not regenerated
or silently reattributed to the corrected package build.
