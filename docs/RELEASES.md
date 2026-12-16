# Release management

## Proposed release and ownership

`release/plan.json` is the authoritative, schema-validated candidate definition:
package names, versions, channel, staged assets, dependencies and license. The first
proposed pair is `arcanai@0.1.0-rc.1` and `@arcanai/pi-integration@0.1.0-rc.1`, on
`next`. Names preserve existing imports. The GitHub repository owner coordinates
review; npm account/scope/name ownership is explicitly **unverified**. A registry
404, including an unpublished historical package, does not establish availability
or ownership. No login, package reservation or registry write is performed here.

Source manifests remain private development/Git-install packages. Preparation
stages public candidate manifests, strips development/workspace/lifecycle scripts,
includes compiled exports/assets/docs/license and replaces the Pi Git dependency
with the exact SDK candidate version. Provider modules remain bundled under their
existing public subpaths; internal plugin workspaces stay private. Do not publish
private workspace manifests as independent packages without a separate reviewed
ownership/version/dependency design.

The plan's license and license-file fields must agree. `UNLICENSED` candidates can
be inspected/tested but are blocked from a public adoption release until the owner
chooses licensing. A source-code license does not confer model/provider/data rights.
Third-party notices accompany the copied BML schemas and external dependencies.

## Prepare

From a clean reviewed checkout:

```sh
npm ci
npm test
npm run release:test
npm run release:prepare
```

The output path contains the proposed SDK version and exact commit. An exclusive
lock prevents concurrent writers; existing output is never overwritten. A completed
bundle appears only after package creation. Preparation records source commit/tree,
plan hash, actual toolchain/OS/architecture, package metadata, file inventory,
SHA256/SHA512 integrity and explicit publication blockers in `manifest.json`.
Each staged package is packed twice and byte equality is checked under the recorded
toolchain. This does not establish cross-toolchain reproducibility. No creation timestamp is embedded into runtime payloads. Rebuilding with a changed
plan/source creates a different candidate and requires new review.

`--allow-dirty` is for local packaging development only. It records a dirty source
and tree digest, creates a separately named bundle and permanently marks that
candidate ineligible for publication. Final review should use CI's clean commit.
Neither an unverified artifact nor a verified candidate is a published release.

Interrupted preparations leave an exclusive `.lock/owner.json` containing PID,
commit and start time. Inspect the owner/process and staging directories before
manual recovery; do not remove an active lock. Only the invocation's own temporary
paths are removed normally. Primary and secondary cleanup failures fail visibly.
If a bundle exists after interruption, inspect its receipt/digests rather than
retrying into or silently replacing it. Retain approved artifacts separately from
short-lived CI storage; do not erase a published/versioned artifact in place.

## Verify

```sh
npm run release:verify -- --bundle /absolute/bundle --manager npm
npm run release:verify -- --bundle /absolute/bundle --manager pnpm
```

Verification checks archive hashes, exact file inventories, safe entries, runtime
and declaration targets, version/dependency/asset completeness, clean installation
with lifecycle scripts disabled, public ESM and TypeScript imports, SDK/reference
examples and two actual Pi session examples against synthetic local HTTP. Minimal
HTTP/Pi installs must not acquire the optional Transformers runtime; a second type
check explicitly installs that peer. No weights are loaded. Published hosted/model
behavior and hardware are not claimed. The verifier uses the manager's ordinary
cache/store; a consumer-only override links the two unpublished candidate archives.
The public manifests retain exact registry versions.

Verification receipts are additive and refuse overwriting. They bind the verified
artifact digests, manager/toolchain/platform and executed checks, and are written
only after required checks and cleanup. The separately probed strict upstream type
profiles may be explicitly `blocked`, with every diagnostic retained; see the
[support matrix](SUPPORT.md#typescript-profiles). A receipt never promotes those
profiles to supported. New/owned declaration errors fail verification. Failure leaves no successful receipt.
A mismatch means reject/rebuild/review; never update a manifest hash to disguise a
failed check. Review source/receipt trust as well as digest equality.

CI prepares/verifies and uploads candidate bundles with **read-only repository
permissions**. It has no publishing job, npm token or OIDC publishing permission.
CI artifact retention is finite; a download/hash receipt is not a release archive
service. Source Git `prepare` compatibility tests remain separate from tarball tests.

## Publication — explicitly outside preparation authorization

Publication requires a separate explicit approval naming package names/versions,
channel and the exact verified tarball digests. Before requesting/using that approval,
resolve license, the documented type-profile blockers or an explicitly reviewed release scope, registry ownership/account access, namespace availability, required
2FA/trusted-publisher configuration and all final source/consumer checks. SDK must
be available before Pi's exact registry dependency can resolve. Reconcile ambiguous
registry writes before retry; never assume a failed response means no version was
created. Verify registry metadata/download integrity and installed capability after
publication before describing the release as available.

This repository intentionally supplies no executable publish workflow. A future
approved publisher must use the reviewed artifacts and actual supported npm
provenance/identity mechanism; the local JSON receipt is not a signed npm/Sigstore
attestation. Configure a protected publishing environment and minimal identity only
within the separately approved publication task. See
[npm provenance](https://docs.npmjs.com/generating-provenance-statements/) and
[trusted publishing](https://docs.npmjs.com/trusted-publishers/).

## Version, upgrade and deprecation policy

Candidates use SemVer prereleases and `next`; no candidate is promoted silently to
`latest`. For the initial 0.x line, documented breaking API/data changes require a
new minor version plus migration guide; compatible additions use minor versions
and compatible fixes use patch versions. Provider protocol behavior, supported
runtime/Pi peers and evidence identities are reviewed compatibility decisions, not
just dependency-number edits. Stable 1.0/public support commitments require a
separate release decision. Do not rename existing public imports as packaging work.

Keep previous package/lockfile/artifact for rollback. Deprecations name owner,
replacement, compatibility obligations and a reviewed removal condition; retain
historical evidence under its original contract. Never rewrite old scores/cards to
make a new package qualify. Update the plan/changelog/support matrix, run relevant
contract/consumer/artifact checks, and review the exact candidate before approval.
