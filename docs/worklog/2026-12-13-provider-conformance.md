# WP1 — Provider conformance and capability discovery

Implementation against ArcanAI main `adbcaafcb2202f0d8161fe2f5c4d8a10ed40bcc1`;
representative consumer BML main `ba80c341145d04fbb9e5a4ea4e749343b16fd7f3`.
Final implementation PR: [ArcanAI #27](https://github.com/jasonmcalpin/ArcanAI/pull/27). The PR is not automatically merged.
The [authoritative roadmap](../DEVELOPMENT-ROADMAP.md) identifies BML's comparison
and capability dashboard as the next package; no later package is implemented here.

## Findings and implemented contracts

Engineering guidance was consulted from the requested
[`engineering-guidelines` repository](https://github.com/jasonmcalpin/engineering-guidelines/tree/07ae922806869652aafa4ba325c62049f000cdc9),
project AGENTS.md files and applicable project/shared skills, including retirement
of superseded authority. The [inventory](../PROVIDER-INVENTORY.md) records the source review and separates
existing/verified, insufficiently verified, partial, missing, unsupported and
consumer-owned responsibilities. Existing execution cards, explicit registration,
provider-owned parsers, native tool arrays, compatible-provider reasoning streams,
exact llama.cpp preparation and BML partial evidence were already implemented.
There is no new inference engine, model evaluator, routing policy or qualification
catalog in ArcanAI.

The existing plugin boundary remains coherent. Extend it with optional JSON-owned
integration descriptors, validated model/runtime-scoped evidence, read-only
`capabilities()` snapshots and explicit requirement negotiation. Plugin support
alone does not prove selected model/runtime support. Unknown is distinct from
unsupported, observed metadata is not independent attestation, and conformance
references do not establish model quality. The original four adapter requirements
remain compatible. New conditional requirements use effective evidence. Known
sampling/output/context restrictions reject before dispatch; exact input plus
reservation never causes implicit truncation or a reduced budget. No fallback,
retry, provider substitution or automatic probing was added.

Confirmed corrections:

- Responses omitted reasoning summaries, cached/reasoning/aggregate usage and
  treated `response.incomplete` output-limit completion as a generic error. It now
  retains distinct output streams, usage and provider termination, rejects duplicate
  item identities and preserves output-index call ordering. Incomplete argument
  fragments never become executable calls.
- Anthropic's default `2026-10-21` protocol removes temperature/top-p. Unsupported
  controls now fail before dispatch. Assistant tool batches omit empty text blocks,
  receipts are grouped into one user content block, and orphan/duplicate identities
  fail explicitly. Existing thinking deltas remain separate from visible text.
- Native HTTP call/receipt association is consolidated in `validateToolHistory()`;
  compatible-provider wire serialization and its required receipt-name contract
  remain intact. Its superseded private association algorithm is retired rather
  than retained as another authority. Direct hosted reasoning tool continuation
  requiring opaque reasoning/signature state is explicitly rejected.
- Ollama retains provided call IDs, serializes originating/receipt IDs, synthesizes
  collision-free missing IDs against known calls, releases its reader, rejects
  unsupported native option names and normalizes reported prompt/generation timing.
- Malformed legacy capability values cannot be coerced into support. Malformed
  plugin output/terminal values fail once without poisoning captured evidence.
  Unowned transport-exception diagnostic payloads cannot bypass credential hygiene.
- Streamed tool fragments obey the host argument capture ceiling before assembly;
  combined reported reasoning/visible usage cannot exceed aggregate output. Native
  output cannot reuse an originating history ID. HTTP/error classifications are
  additive; retryability is supplied only for known outcomes. Known configured
  credentials are redacted at the built-in adapter boundary.
- The existing lockfile was stale and `npm ci` failed against already-declared
  workspace/Transformers dependencies. It is synchronized without selecting a new
  model/runtime dependency. Dry-run clean-install validation now passes.

The shared, capability-aware conformance suite is public at `arcanai/conformance`.
It uses finite declarative cases and provider-specific controlled transport
bindings, with common assertions and report statuses. The
[plugin authoring guide](../PLUGIN-AUTHORING.md) and
[working public-interface reference](../../examples/plugins/verify-reference.mjs)
cover configuration, registration, normalization, usage, cleanup and verification.
No untrusted plugin scanning or execution is introduced.

The organization review retains canonical cards/types, the existing execution core
and the five plugin boundaries. Cohesive capability, native-history and error
contracts have separate shared modules; conformance has one dedicated module and
manifest. Descriptors stay adjacent to their provider; developer/live utilities
stay outside browser-neutral core. No consumer depends on another repository's
private implementation.

Operational prerequisites remain explicit: dependency installation is host-owned
through the synchronized lockfile; endpoints, existing weights and service guards
are operator-configured; scoped capability observations are optional unless an
operation requires them; hosted credentials/live checks are intentionally optional.
Missing required capabilities or live endpoints fail visibly. No new service,
environment variable, database or automatic residency manager is required.

## Executed verification

[Verification files and hashes](../conformance/verification-2026-12-13/manifest.json)
retain command output and consumer evidence.

| Verification | Result | What it establishes |
| --- | --- | --- |
| Base regression reproduction | Four intended failures against `adbcaaf`; retained before-fix output | Concrete Responses/Anthropic discrepancies; not a model test |
| `npm test` | 118 tests passed; core and all five plugin builds included | Existing contracts, new negotiation/normalization, shared applicable conformance, credential handling, limits, cancellation/cleanup and same-instance failed-batch recovery |
| Shared fixture reports, two independent projections | Byte-identical under the recorded environment | Reproducible conformance projection; not live provider compatibility |
| Public reference example | Invocation and selected conformance checks passed | Actual plugin developer workflow using public interfaces |
| Fresh tarball install | All public subpaths imported; packaged generation and report succeeded | JSON descriptors and conformance assets ship across the public package boundary |
| BML focused integration | 19 tests passed in isolated checkout with candidate package overlay | Browser executor/card bridge, native histories/batches, reasoning, exact input accounting, partial failure evidence and recovery through a real loopback HTTP test server |
| BML typecheck/build | Passed; normal existing large-chunk advisory retained | Source and browser bundle compatibility; not new browser hardware qualification |
| BML paired-artifact contracts | Passed | Timing/identity comparability rules remain intact |
| Mini live smokes | Both final controlled integrations passed | Installed llama.cpp behavior under the recorded profiles, including native batches and subsequent continuation |

The final deterministic reports cover 46 selections per plugin:

| Plugin | Passed | Unsupported | Not evaluated | Not applicable |
| --- | ---: | ---: | ---: | ---: |
| Compatible Chat Completions | 38 | 5 | 3 | 0 |
| OpenAI Responses | 38 | 8 | 0 | 0 |
| Anthropic Messages | 36 | 10 | 0 | 0 |
| Ollama | 38 | 8 | 0 | 0 |
| Transformers.js port | 10 | 20 | 5 | 11 |

These counts describe tested execution contracts, not model scores. Unimplemented
modalities/lifecycle APIs are unsupported or unknown; HTTP framing/status checks
are not applicable to an embedded runtime. Existing owned-runtime loading/disposal
checks remain in the full test suite. Native JSON checks establish serialization
only, not provider enforcement. Fixture report event lists omit supervisor
heartbeats so scheduling jitter does not change the deterministic projection.

Reproduce:

```sh
npm ci
npm test
npm run conformance -- --output .artifacts/conformance
node examples/plugins/verify-reference.mjs
```

Reports record Node `v22.22.2`, plugin package `0.0.0`, controlled protocol fixture
identity, candidate source SHA-256 and dependency lock SHA-256. The source digest
identifies the candidate file snapshot rather than mislabeling an uncommitted tree
as a released commit. Current deterministic reports and the release Qwen3 smoke
use source digest `414264148e0d76f0d702d26e9a54b18976efb75d1e3b077092a4905a00d27dcf`.
The retained Qwen4 thinking smoke uses `e9b67cfab043796474bbc3205a0289d5aa785732292c8fa0c772e1dc1f243002`.
Later changes validate malformed legacy declarations/plugin values and discard
unowned transport-exception payloads. Valid provider serialization and runtime
settings are unchanged. Eight successful retained live observations are replayed
through the current normalizer; that is deterministic replay, not a claim of a new
Qwen4 live generation.
Final CI is checked on the PR head independently of these local observations.

## Live verification and operational evidence

Current-source release evidence is under
[`live-mini-2026-12-13-release`](../conformance/live-mini-2026-12-13-release/) (Qwen3).
The broader two-model helper-capability smoke, including live Qwen4 reasoning, is
under [`live-mini-2026-12-13-capabilities`](../conformance/live-mini-2026-12-13-capabilities/).
Earlier integration development smokes are retained under
[`live-mini-2026-12-13-final`](../conformance/live-mini-2026-12-13-final/) and
[`live-mini-2026-12-13`](../conformance/live-mini-2026-12-13/): these preceded the final
explicit runtime-helper requirement checks. The first also preceded final
identifier/termination validation and source-digest recording. They are development
evidence, not replacements for the final observations. None of these smokes is
model qualification evidence.

Reuse of BML's existing `experiments/mini-comparison/operate.py` at `ba80c34`
established one isolated service at a time, fixed runtime settings, 4096 allocated
context, memory/thermal guards, telemetry, observed argv and unconditional service
and file restoration. The temporary BML smoke hook was restored byte for byte.
The operator started installed artifacts; no model/runtime installation or routing
changes occurred. The standalone command in this repository assumes an operator
has already provided a guarded deployment.

| Final live condition | Qwen3-4B Q4_K_M | Qwen4-35B-A3B UD-IQ4_XS thinking |
| --- | ---: | ---: |
| Source snapshot | `41426414` release | `e9b67cfa` plus current normalization replay |
| llama.cpp | `b13178-42db93ea2` | `b13178-42db93ea2` |
| Allocated context | 4096 | 4096 |
| Output reservation per request | 256 | 1024 |
| Launch to readiness | 2.13 s | 7.60 s |
| Controlled smoke wall time | 4.07 s | 46.82 s |
| Native call batch observed | Two calls | Two calls |
| Associated mixed successful/denied fixture receipts | Continuation completed | Continuation completed |
| Cancel then subsequent generation | Passed | Passed |
| Reasoning events | Not emitted with thinking disabled | Preserved separately |
| Reliable reasoning/visible token split | Unavailable | Unavailable |
| Minimum sampled available host memory | 21.63 GB | 20.46 GB |
| Maximum sampled hwmon temperature, all sensors | 60.625 C | 69.75 C |

The final smoke observes inspection/count helpers and explicitly requires their
effective capabilities before inference. Their integration support alone leaves
selected-runtime availability unknown until those observations exist.
Exact preparation uses the existing server template/tokenizer helper. Each retained
request records prepared input, reservation, separate preflight overhead, usage,
event ordering and SDK timing. Across five requests, preflight was about 15.1 ms
for Qwen3 and 249.6 ms for Qwen4; it is outside request-inclusive SDK latency. This
small integration smoke is not a latency/throughput benchmark or a capability
comparison. Both models emitted valid two-call batches; only controlled fixture
receipts were supplied. No arbitrary tools were executed or authorized.

[Host summaries](../conformance/verification-2026-12-13/host-summary.json) preserve
sampled memory, lifetime process high-water marks, cgroup peaks, swap and thermal
limits alongside the raw `/proc`/hwmon/disk samples and server logs. Process lifetime
VmHWM, sampled RSS and cgroup memory are different measures. Reclaimable/shared
model pages mean RSS cannot be interpreted as exclusive unreclaimable consumption.
Host swap and GPU/SSD counters include other processes; old swap residency is not
evidence of active swapping during a request. Two-second samples can miss peaks.
These observations cannot establish sustained extended-context/generation safety.
Reproduce the safety projection with
`python3 docs/conformance/verification-2026-12-13/project-host.py`; collection
remains owned by the retained BML operator.

[Before](../conformance/live-mini-2026-12-13-release/before.json) and
[after](../conformance/live-mini-2026-12-13-release/after.json) snapshots match: original
production PIDs/argv are preserved; experimental launch/profile bytes match; the
experimental units are inactive. No AI Gateway, Taro, Cloudflare or application
routing changed. BML main and its pinned dependency remain unchanged; focused
compatibility used a temporary checkout/package overlay, not an unmerged pin.

## Standards and normalization decisions

The review used official protocols and implementation contracts:

- [OpenAI Responses streaming events](https://developers.openai.com/api/reference/resources/responses/streaming-events): distinguish summary/text/function deltas and incomplete termination with provider details. ArcanAI retains a terminal output-limit outcome without claiming the answer completed correctly.
- [Anthropic API versioning](https://platform.claude.com/docs/en/api/versioning) and [streaming Messages](https://platform.claude.com/docs/en/build-with-claude/streaming): preserve the configured API version, reject removed controls, maintain content/usage/terminal semantics. Opaque signatures are not approximated by reasoning text.
- [Ollama native API types](https://github.com/ollama/ollama/blob/main/api/types.go) and [tool calling](https://github.com/ollama/ollama/blob/main/docs/capabilities/tool-calling.mdx): distinguish native IDs from older ID-less conventions, use native named receipts and reported nanosecond timing. Newer protocol documentation does not prove compatibility with this Mini's old installed Ollama `0.5.12`; no live Ollama generation was claimed.
- [llama.cpp server contract](https://github.com/ggml-org/llama.cpp/blob/42db93ea2bf0b25015d3daa2013a007dd565610b/tools/server/README.md): explicit compatible endpoint extensions, prepared-input counting and observed allocation. An OpenAI-style hostname is not a feature guarantee.
- [Transformers.js streamers](https://huggingface.co/docs/transformers.js/api/generation/streamers): callback observation and SDK normalized incremental streaming are distinct. Controlled SDK tests do not qualify real hardware.

## Consumer impact and remaining limits

Existing cards, generate/stream signatures, result fields and four capability
requirements remain usable. Added fields are optional. Requests that previously
sent invalid Anthropic sampling settings, malformed native histories or unsupported
options now fail explicitly before dispatch. The compatible endpoint must report
its choice termination reason; live llama.cpp and retained protocol fixtures do.
No BML scoring/test-card/qualification changes are needed, and no BML dependency PR
is created solely to advance an unchanged consumer pin.

Full hosted live verification remains not evaluated: no paid requests or new
credentials were used. New browser/Node CPU/WebGPU model hardware qualification,
all compatible endpoints, exact usage splits absent from providers, opaque hosted
reasoning/tool continuation, canonical structured output guarantees, embeddings,
rich lifecycle interfaces and automatic capability attestation remain unsupported
or unverified as specified by the inventory. Arbitrary third-party plugin logs
cannot be claimed credential-safe. Host snapshot freshness and deployment resource
scheduling remain host responsibilities. These limits are explicit; no unknown
feature is promoted into a model qualification.
