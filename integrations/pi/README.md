# Pi / ArcanAI evidence integration

An independently installable Pi package. Pi owns selection policy and tools;
ArcanAI owns provider execution; BML owns evaluations and qualifications. This
package is **outside ArcanAI's core package, exports and npm workspaces**. Installing
ArcanAI or BML does not install Pi. No private repository is required.

Supported host: Node >=22.19 and published Pi **1.10.0**. Review sources:
[Pi providers](https://github.com/earendil-works/pi/blob/9073d3675ac1ecdc7e3f41b89301a3c59ce05c04/packages/coding-agent/docs/custom-provider.md),
[extensions](https://github.com/earendil-works/pi/blob/9073d3675ac1ecdc7e3f41b89301a3c59ce05c04/packages/coding-agent/docs/extensions.md),
[packages](https://github.com/earendil-works/pi/blob/9073d3675ac1ecdc7e3f41b89301a3c59ce05c04/packages/coding-agent/docs/packages.md).
Published npm implementations are the acceptance target; upstream main has changes
beyond 1.10.0, including a new model-runtime disposal method not present in npm.
No upstream fork, Pi modification, proxy daemon or alternate inference engine.

## Licensing hold

The SDK and this integration remain **UNLICENSED pending intellectual property
review**. MIT is the preferred intended license; no MIT grant is authorized.
Source and staged review manifests retain `private: true`. Preparation and local
verification do not authorize registry publication. Existing third-party notices,
including BML schema notices, retain their own licenses.

## Install

WP9 prepares an unpublished `@arcanai/pi-integration@0.1.0-rc.1` tarball with
`arcanai@0.1.0-rc.1`. Follow the [candidate-pair installation guide](https://github.com/jasonmcalpin/ArcanAI/blob/main/docs/INSTALLATION.md#pi-candidate-pair)
for script-free npm/pnpm installation and the explicit local dependency override
needed before registry publication. Inspect the bundle's manifest, hashes and
verification receipts. Install the resulting package directory into Pi; a tarball
is not itself a Pi extension directory. No package is published by WP9.

The existing reviewed Git-checkout installation remains supported:

```sh
git clone https://github.com/jasonmcalpin/ArcanAI.git
cd ArcanAI
# Check out an explicitly reviewed merged commit or release commit.
cd integrations/pi
npm ci --ignore-scripts
pi install "$PWD"
```

Pi itself is installed separately (`npm install -g --ignore-scripts
@earendil-works/pi-coding-agent@1.10.0`). The integration's SDK dependency is pinned
to the already merged public ArcanAI `cf1c25a` commit. It needs network access
for initial npm/Git dependency installation; no model downloads are performed.
The package can also be packed/installed with npm. It is not yet published.
The public candidate replaces only its staged dependency with the exact SDK
candidate version; the Git-install manifest retains its reviewed pin. See
[release management](https://github.com/jasonmcalpin/ArcanAI/blob/main/docs/RELEASES.md)
for licensing, registry ownership, approval gates and upgrade/rollback policy.

## TypeScript

The three public exports include declarations. Strict Pi declaration checking is
verified using TypeScript Node16 module/resolution, `resolveJsonModule: true`,
ES2024/DOM and Node types, with `skipLibCheck: false`. Pi 1.10.0's upstream model
JSON declarations block strict NodeNext checking (TS1543). This package does not
hide that failure. See the [support matrix](https://github.com/jasonmcalpin/ArcanAI/blob/main/docs/SUPPORT.md#typescript-profiles)
for the separate SDK and optional embedded-runtime profiles.

## Working protocol example

From `integrations/pi`, run `node examples/demo-server.mjs` in one terminal and
`node examples/session.mjs` in another. The second command uses Pi's actual package
loader, command handling, model registry and session loop, then prints the final
message and nullable accounting diagnostics. It cleans its temporary session.
Run `node examples/session.mjs examples/cost-config.json` to exercise the same
package with versioned synthetic pricing and an observed-task budget. The
`reported-charge-only` policy rejects the unavailable invoice amount.
`examples/pricing.json` demonstrates all five cost conditions; none is a market
price or real charge. Stop the demo server with Ctrl+C. Its usage numbers, catalog and answers are
**synthetic protocol fixtures**, not model measurements or qualifications.
The small fixture session disables compaction, caching and retries; it exposes no
tools. Tests separately exercise native tool proposals and receipts.

## Configure a real deployment

Set `PI_ARCANAI_CONFIG` to an absolute, operator-reviewed JSON file matching
`schemas/config.schema.json`. Configuration is read only from this explicit path;
it is never discovered from an untrusted project. Supply:

- A pinned BML catalog file and its canonical SHA256 (`digest` from the
  `./selection` package export sorts JSON object keys).
- Explicit `instances`: `openai-compatible` or `ollama`, an HTTP(S) endpoint,
  optional credential **environment variable name**, host limits, and model-bound
  ArcanAI capability observations. Credentials never belong in cards/evidence.
- Authorized candidates: a public execution card, its digest, exact BML profile
  ID/digest and upstream model/revision. Card plugin IDs use
  `@arcanai/plugin-openai-compatible` or `@arcanai/plugin-ollama`.
- Named policies and optional pinned pricing/task-cost files.

Use `examples/config.json` as a structural example, replacing the synthetic
catalog/profile/card and capability observations with real approved definitions.
The integration will not infer support from a model name, probe/load weights,
start services, register undeclared plugins or invent a revision. Missing configured
credential variables fail startup. Pi's provider registration uses a local
"operator-configured" marker; upstream credentials come from each explicit
instance, not that marker or Pi login. Hosted login/OAuth is not implemented.

Inside Pi, run `/arcanai-select POLICY_ID`. It displays eligible and rejected
candidates and activates the preferred eligible model using `pi.setModel`.
`/arcanai-evidence` displays the latest persistent decision/accounting records.
Every request repeats availability/evidence/capability checks. If a selected
candidate becomes ineligible it fails; it does not substitute another model.
Sessions restored/reloaded must explicitly activate a policy again.
Manual model switching cannot bypass the policy gate.

The endpoint model-list query establishes only advertised model membership. A
failed query is unknown, HTTP 401/403 is denial, and a successful list without the
model establishes absence. Registration/capability declarations are not readiness
or independently attested model bytes. Full BML profile and card digests pin the
operator-approved binding; model/revision, context and output-budget mismatches
are rejected. The operator remains responsible for matching quantization,
protocol, runtime build, hardware and provider settings to that binding. Decisions
state this limited identity assurance; no independent deployment qualification is
inferred.

## Policy and budget semantics

Policy definitions are independently editable JSON, not model-specific code.
They specify required **effective** ArcanAI capabilities, minimum known execution
limits, evidence age/status, recorded measurement bounds and lexicographic
preferences. Unknown capabilities cannot meet a requirement. Unknown measurements
remain null and have an explicit `reject` or `observe` disposition; unknown values
sort after measured values, never as zero. No aggregate model score is introduced.

Measurement selectors are JSON pointers to recorded BML performance/resource
measurements or complete required-test ratios. They select exact artifact/case/
budget/machine fields; no pooling across those dimensions. Reliability-study
selectors name a WP5 study, exact condition digest and stratum, and can use a
recorded confidence-interval bound or observed fraction. The model, runtime,
hardware, dependency, protocol and budget must match. Incomplete or incompatible
conditions remain unavailable. Finite-frame intervals retain the study's
interpretation; they are not universal future-task probabilities. A discovery
profile stays discovery/provenance-limited even when a consumer permits its use.

`costRules` name `taskCostIds` for separately pinned same-task observations by exact profile and
can bound `estimatedCost` or `reportedCharge` in a named currency. Preferences may
rank those same rule IDs. Missing costs reject by default in example budget
policies; choosing `observe` leaves the missing measurement visible. These are
**recorded-task admission filters**, not a future spending cap. No reservation,
provider billing authorization, quota transaction, pre-dispatch exact prompt cost,
retry ledger or enforceable end-to-end monetary budget is implemented. A hard cap
must not be claimed on the strength of this package.

Candidate pricing references name both the snapshot ID and revision. Pi displays
USD only; other-currency estimates stay in diagnostics and are not converted.

Pricing snapshots follow BML's versioned public schema. API rates/minimum charges,
subscription fees/quota and separately sourced marginal charges, local measured
resource components, self-hosted allocation components, and unknown pricing remain
different conditions. Estimates include formula, snapshot ID/revision and
provenance. No subscription fee is divided into invented per-token rates; no local
or self-hosted token count implies free infrastructure. Declared resource component
estimates cover only those components, not total ownership cost. Differential
cache rates require measured splits. An identical input/cache rate can support an
estimate without a split because the unknown cannot change that estimate.

Task-cost observations retain per-attempt measured usage, estimates and reported
charges separately. Failed/cancelled attempts count when their charges are known;
partial/unmeasured attempts or incomplete task coverage make the total unknown.
Task IDs/versions, immutable artifact digests and pricing digests prevent silent
rebinding. These supplements are operator-approved data, not new BML scorer output
or independently audited invoices. Historical BML runs/catalogs are never modified.

## Accounting compatibility and blocked paths

Pi requires numeric usage/cost fields; ArcanAI correctly keeps missing counts
absent. Nullable `arcanai-accounting` diagnostics and `arcanai-evidence` session
records retain original usage and separate estimates. Pi numeric cache-write and
cost-breakdown slots may be placeholders; missing prices also need numeric display
placeholders. A warning and persistent status explicitly identify incomplete
accounting. **Displayed Pi totals are not authoritative zero-cost evidence.**
They never enter selection, qualification, our cost formula or budget checks.

Reviewed Pi 1.10.0 compaction uses `usage.totalTokens` or the sum of counts and
ignores failed/aborted messages. Successful integration turns therefore require
measured input/output totals with consistent provider totals. Unknown counts
produce an explicit integration-accounting error with partial text retained,
not a successful zero-token response or a model-quality failure. Accurate totals
feed Pi context management; missing cache buckets are not added as measured data.

Pi cache statistics and warming use numeric cache buckets and rates. No cache TTL
is advertised and cache warming is vetoed. Active cache counts, or handoff from a
history with reported cache activity, are blocked: unavailable cache-write
accounting could fabricate cache-miss pricing. Numeric placeholders are never used
to estimate those savings. Built-in Pi 1.10.0 has no monetary spending-limit check
in the reviewed session/agent paths; third-party budget/accounting extensions that
read these display fields are **unsupported/blocked** until they can consume the
nullable records. Do not enable them with this provider. WP9 tracks richer upstream
accounting compatibility. ArcanAI's core contract is unchanged.

## Supported execution and limitations

Text, Unicode, text tool results, native completed tool proposals, streaming text/
reasoning, provider usage when exposed, cancellation, ordinary/length/error
termination and recovery are supported through ArcanAI's public SDK. Pi executes
and authorizes tools; the integration never executes them. Incomplete/failed
responses never publish tool proposals. Payload/response/event inspection hooks
are honored. Payload replacement cannot substitute models, tools or output budgets.

Image/audio/video content, signed opaque reasoning handoff, OAuth, deferred work,
custom reasoning controls, arbitrary sampling maps, automatic model/provider
fallback and cache-active accounting are rejected. Requested output must match the
approved evidence budget; it is never silently lowered. Pi compaction/summarization
settings must be compatible with the selected model's context/output limits.
Provider/model changes require another explicit selection. Pi itself runs with the
launching user's privileges; this extension provides no tool sandbox.

## Development verification

`npm run check`, `npm test`. Tests include actual Pi package loading/session
execution against deterministic HTTP service fixtures, SDK/provider wire streaming,
tools, cancellation, missing models/counts, denial, partial/error recovery,
incompatible identities, stale evidence, WP5 condition matching, nullable accounting,
cost conditions and recorded-task budgets. This proves integration behavior, not
live model quality, hosted billing accuracy or all-platform support. No paid API
or model campaign is required. Source/schema provenance and release verification
are recorded in the repository WP8 worklog.
