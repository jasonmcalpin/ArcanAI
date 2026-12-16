# WP8 public Pi integration — 2026-12-15

## Goal, review and acceptance

User selected Pi as the first external evidence-informed consumer. Preserve
ArcanAI execution, BML qualification and consumer policy/tool authority boundaries.
Acceptance: independently installable supported Pi extension; explicit registrations;
scoped evidence/capability/resource/reliability/cost/performance policies; observable
rejections/staleness/unknowns; cancellation, failure and subsequent recovery;
nullable authoritative accounting; unchanged historical evidence and existing
consumers; documented examples and separate public-adoption follow-up. Leave PRs
unmerged. Shared guidance consulted: `785536ac8eca3bc79b1a0a6e002fdeb89e9ef6f6`,
requirements-review, architecture-review, failure-semantics and change-verification.

Started from merged SDK `cf1c25a` and BML `484fe10` after passing post-merge CI.
Reviewed Pi provider/extension/package/transcript/usage/compaction/cache contracts
at upstream `9073d3675ac1ecdc7e3f41b89301a3c59ce05c04` and published npm 1.10.0.
The npm API is the tested contract. For example, npm ModelRuntime has no disposal
method added later on main; tests own/dispose sessions and temporary directories
without inventing that lifecycle API. No upstream fork or core SDK changes.

## Architecture and delivered behavior

`integrations/pi` is an independent package, not an SDK workspace, core export,
root dependency or BML dependency. It depends only on public packages and the
already merged SDK commit. Pi-specific code lives there; neutral selection/cost
helpers have no Pi import. BML owns catalog and new optional pricing/task-cost
schemas; distributed copies record exact source/hash in `schemas/sources.json`.
Existing public SDK card/plugin/stream/capability interfaces were sufficient.

The package uses Pi's loader/registration/command/model/session contracts and
public ArcanAI OpenAI-compatible/Ollama plugins. It never executes tools or starts
providers. Reviewed JSON candidates/policies pin profiles/cards and choose finite
measurement projections/preferences. It rejects wrong models/revisions, profile
hashes, context/output budgets, capability gaps, missing/denied inventory and stale
conditions without fallback or truncation. Availability failures stay unknown;
model absence needs a successful list. Deployment/profile mappings remain
operator-attested, explicitly distinct from independent runtime qualification.

WP5 intervals require exact condition, hardware, dependency, protocol and budget
identity; incomplete coverage stays unavailable. Measured test ratios require
complete required coverage. Discovery evidence stays discovery evidence; no model
qualification or new aggregate score is introduced.

Cost review found adequate optional SDK usage and BML measurement contracts, but
no implemented pricing/task-cost interchange schemas. The paired [BML PR43](https://github.com/jasonmcalpin/browser-model-lab/pull/43) adds
only those neutral data contracts/docs/tests. Consumer estimates distinguish API,
subscription, local/self-hosted resource components and unknown costs; subscriptions
never imply token rates, and local tokens never imply free infrastructure. Prices
have version/provenance/effective intervals. Attempts retain measured usage,
estimates and reported charges separately. Same-task cost filters/preferences
compare exact observations, with all attempts counted and incomplete totals null.
Recorded-task budgets do not claim future monetary enforcement. Non-USD estimates
stay currency-labeled diagnostics; Pi USD displays never relabel them as dollars.

## Failure and uncertainty review

Pi requires numeric accounting. User authorized display compatibility only with
nullable authority, explicit warnings, exclusion from policy/budget/qualification
and blocked paths where numbers affect operation. All adaptation stays in this
package. Source SDK accounting and BML evidence remain unchanged.

Inspected published Pi compaction, cache statistics/warming, session usage totals
and agent loops. Compaction consumes total tokens and ignores error/aborted
responses; successful turns require consistent measured input/output counts.
Unknown totals produce an integration error with retained partial text, never a
successful zero-token response or a model-quality failure. Costs are computed only
from nullable source observations, never Pi numeric fields. Reported live charges
remain unknown because the SDK does not establish a billing charge contract.
Failed/ambiguous execution cannot establish a complete request price.

Cache statistics inspect all session entries, including branches and cache-warm
records. Full-session cache activity blocks before dispatch; active returned cache
counts block successful publication. No cache TTL is advertised and warming is
vetoed. Third-party budgets reading Pi numeric placeholders are unsupported and
must not be enabled. No built-in monetary spending-limit path was found in the
reviewed Pi session/agent code. Numeric display totals are explicitly incomplete,
not a free-execution or spending-control guarantee. No detection/control of arbitrary
third-party extension code is claimed.

Payload/response/event hooks are honored. Model/tool/output-budget payload
substitution is rejected. Observer failure cancels owned response bodies and
preserves secondary cleanup failures. Completed tool calls are withheld until the
whole result is validated; incomplete/failed turns cannot publish executable calls.
Unknown completion, unsupported content/options, cancellation and availability
failures retain their distinct caller-visible outcomes. No automatic retry/fallback
was added; Pi retains its host-owned retry and tool policy.

## Executed verification

- SDK `npm test`: 153 tests passed, including builds, provider/public exports and
  error sanitization/recovery. No core/plugin/source/package contract changed.
- BML paired change: 111 Node and 233 Vitest tests pass, 19 pre-existing OS tests
  explicitly skipped; typecheck/build, 74-definition freshness and exact 252-profile
  catalog reproduction pass. Historical raw/evaluation/source bytes are unchanged.
- Pi `npm test`: 22 tests pass. Actual Pi package-loader/session selection and
  generation run through public SDK HTTP streaming to deterministic test services.
  Tests cover actual Pi-owned native tool execution/continuation, proposals/results, Unicode/empty/length responses,
  instrumentation, missing models/counts, malformed streams, denial, cancellation,
  partial output, subsequent recovery, full-history cache blocking, incompatible
  evidence, WP5 conditions, all cost kinds, currency, partial attempts, comparable
  cost preferences/budgets and unavailable charges. No provider is mocked inside
  Pi or ArcanAI; the HTTP service is a fixture, not a live trained model.
- `npm run check` and `npm pack --dry-run` pass. Packed package installation and
  public integration/cost imports pass in a fresh temporary consumer directory.
- Both documented examples (`node examples/session.mjs` and the cost-config variant)
  pass through Pi's actual package loader against `examples/demo-server.mjs`.
  Examples are explicitly synthetic, grant no tools and clean their session/server
  resources. No model downloads, real hosted billing, paid requests or campaigns.
- Core dependency/packaging inspection confirms no Pi/private dependency or
  integration files in the core npm artifact; BML schema copies match their owner.
  Diff/whitespace and historical-source preservation checks pass.

## Operational prerequisites and remaining limits

Operator-configured: Node >=22.19, Pi 1.10.0, approved config/evidence digests,
explicit reachable provider instances, accurate model-bound capability/limit claims,
and required credential environment variables. Missing required values fail visibly.
Automatically provisioned by installation: public Git/npm dependencies. Optional:
provenanced pricing/task-cost supplements, with unknown costs retained when absent.
No production deployment, service activation, model loading or SDK runtime change.

Only the finite text/native-tool OpenAI-compatible/Ollama integrations are verified.
Images, opaque signed reasoning, OAuth, deferred work, arbitrary sampling/reasoning,
cache-active accounting and enforced future spending are unsupported/blocked, not
silently degraded. Endpoint inventory is not independent model-byte/runtime
attestation. Hosted billing accuracy, real-model consumer qualification, other Pi
versions, interactive TUI usability and cross-platform execution remain unverified.
The updated authoritative roadmap records WP8 and dedicated WP9 public packaging,
publication and documentation work, without implementing that separate release.

Final failure review added package-owned bounded/sanitized cause records so an
SDK-normalized aggregate cannot discard the original response-observer error or
secondary response-cleanup code. A fault-injection regression verifies both
consumer-visible causes and subsequent successful execution. SDK core unchanged.

Reliability matching also requires populated model/runtime/dependency/hardware
identity fields; two absent fields cannot count as compatible observations. The
condition regression covers missing identity as well as conflicting context.

## PR35 configuration validation corrections

Before merge, reproduced two validation omissions against `7d62e84`: an estimate
could retain a valid snapshot identity/digest while declaring another currency,
and cost rules could reuse each other's or measurement rule IDs and overwrite
shared metric entries. The focused pre-fix run produced five missing-exception
failures (plus the two enclosing test failures); positive compatibility cases passed.

The Pi configuration validator now requires each estimate's currency to match its
resolved pricing snapshot, including measured zero and unavailable amounts. Known
estimates still require the existing revision/digest binding; unavailable estimates
without an available snapshot retain their existing null contract. No currency
conversion is attempted, and independently reported charges keep their own currency.
Each policy now has one unique-ID namespace spanning measurement and cost rules.
The same IDs may still be used in a different policy.

Executed `npm test` in `integrations/pi`: 33 tests pass, including the focused
regressions and the existing Pi/provider/cost/recovery checks. `npm run check` and
whitespace checks pass. Only this integration validator, its regression coverage
and this worklog changed. No public signatures/schema changes, historical evidence
edits, model campaigns, operational prerequisites or WP9 work. Final-head CI is
recorded on PR35; the PR remains unmerged.
