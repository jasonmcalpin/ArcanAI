# Support and verification matrix

This is a release contract, not a universal model/hardware guarantee.

| Surface | Candidate scope | Verification / remaining prerequisite |
| --- | --- | --- |
| SDK core | ESM; Node >=22; schema 1.0/1.1 and existing public subpaths | Unit/provider contracts, clean tarball JS/types/examples and existing Git consumers |
| Pi package | Node >=22.19, Pi/AI 1.10.0 exact peers | Actual Pi loader/session/native-tool/cancellation/recovery fixtures and installed examples |
| npm/pnpm | npm supplied by the tested Node and pnpm 10.15.0 | Candidate pair installs with scripts disabled and explicit local dependency override |
| Linux/macOS packaging | Release CI records OS/Node/package-manager versions per receipt | Artifact/consumer verification, not native inference or GPU acceptance |
| Windows | Source/runtime design remains platform-neutral where existing contracts permit | Release tooling/real provider/hardware acceptance not verified here |
| Browser core | Browser-neutral execution contracts retained; Node card loading separate | Optional browser/bundler/WebGPU acceptance remains deferred; no Node install proof is a browser runtime proof |
| HTTP providers | Explicit Ollama, compatible Chat Completions, Responses, Messages and scoped Gemini GenerateContent | Protocol fixtures; operator must verify installed service/model/auth/access/version and charges |
| Embedded provider | Explicit Transformers.js 4.3.2 optional peer and reviewed runtime card | Loader/injected-runtime and installed-declaration checks; real Mac/CPU/WebGPU/vision model qualification remains separate |

Artifact verification exercises public imports, JSON assets, ESM/types, deterministic
SDK examples and actual Pi sessions against a synthetic local server. It loads no
weights and makes no paid provider request. Live examples are marked opt-in and
fail on missing operator configuration. Third-party package/model licenses remain
independent requirements.

## TypeScript profiles

Strict library checking stays enabled (`skipLibCheck: false`). SDK core and HTTP
subpaths are checked with NodeNext resolution and ES2022/DOM/Node types. Pi's
published declarations pass Node16 resolution with `resolveJsonModule: true`,
ES2024/DOM and Node types. The verifier records these profiles separately.

Two strict profiles are **blocked by existing upstream declarations**:

- Pi 1.10.0 under NodeNext: provider model `.d.ts` JSON imports lack the required
  import attributes (TS1543). Use the verified Node16 configuration for Pi types.
- The optional Transformers.js 4.3.2 loader import under NodeNext: transitive
  tokenizers exports lack extensions (TS2834); Transformers declarations include
  incompatible overrides (TS2416) and missing Float16 types (TS2552/TS2304).
  Strict embedded-loader type adoption requires upstream fixes and a reviewed
  compatible dependency/toolchain update. HTTP-only SDK consumers are unaffected.

These checks run and retain full structured diagnostics in artifact verification
receipts with `status: blocked`; they are not reported as passing. New diagnostic
codes/files, including all SDK/integration-owned errors, fail verification. No
`skipLibCheck`, ambient replacement declarations or core contract changes conceal
the errors. Resolve these limitations before claiming support for these profiles;
runtime fixture success does not establish declaration compatibility.

## Retained limitations and deferred requirements

- Full signed/opaque reasoning continuation and broader Gemini Interactions/tool
  history, multimodal/embedding APIs, WebLLM/Bedrock and other providers remain
  scoped future work. Existing raw option passthrough is not implementation proof.
- Hosts retain tool authorization, routing, persistent jobs, retries, reconciliation,
  lifecycle/residency/admission policy and model provisioning. Native plugins are
  trusted process code; this package provides no OS sandbox or adversarial boundary.
- Missing measurements/pricing stay unknown. Pi cache-active/history paths and
  third-party budget readers of placeholder fields remain unsupported/blocked.
  No future spending guarantee, remote-stop proof or billing ledger is added.
- BML/Aether and other consumers retain reviewed pins and require their own upgrade/
  integration/hardware evidence. Historical benchmark evidence is never rewritten.
- IP review/license grant authorization (MIT intended only; currently UNLICENSED),
  registry ownership, publication authorization,
  signed npm provenance and actual registry availability are separately recorded.
  A locally verified candidate is not a published or deployed capability.

The authoritative roadmap preserves these deferrals and records proposed WP10–13.
Future adapter support must use consumer-owned integrations and explicit registration,
with no Pi/OpenCode/Continue/application dependency introduced into SDK or BML core.
