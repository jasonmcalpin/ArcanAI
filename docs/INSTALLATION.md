# Installation and upgrade guide

## Candidate artifacts

WP9 prepares local/CI npm tarballs. No registry release is available from this work.
Both packages remain UNLICENSED pending IP review; MIT is intended only and not
authorized. Source and review tarballs retain `private: true`. These local review
instructions do not imply license clearance or publication approval.
Use the exact reviewed bundle with `manifest.json` and the relevant successful
`verification-*.json` receipts. Run `sha256sum` (or macOS `shasum -a 256`) and compare
artifact digests to the reviewed manifest. A hash detects changes relative to that
manifest; it does not authenticate an untrusted manifest or provide npm provenance.

```sh
npm install --ignore-scripts /absolute/bundle/arcanai-0.1.0-rc.1.tgz
# Equivalent package manager:
pnpm add --ignore-scripts /absolute/bundle/arcanai-0.1.0-rc.1.tgz
```

The SDK artifact contains compiled JavaScript, TypeScript declarations, JSON assets,
README, API/install/support/release documentation and examples. It contains no
workspaces, prepare/install scripts, compiler dependency, Pi code or BML package.
Core runtime dependency Ajv is installed by the package manager. Initial installation
needs registry access or an explicitly populated package-manager cache; a tarball
alone is not an offline dependency mirror. Lock the resolved artifact in your app.

SDK runtime baseline remains Node >=22; Pi requires >=22.19. ESM consumers use
`import`; CommonJS `require` is not an advertised export. Browser consumers must
use their bundler and the browser-neutral core; `arcanai/node/cards` requires Node.
See the support matrix for executed platform/consumer checks and unverified paths.

Run the packaged deterministic examples without weights or credentials:

```sh
node node_modules/arcanai/examples/sdk/quickstart.mjs
node node_modules/arcanai/examples/sdk/streaming.mjs
node node_modules/arcanai/examples/plugins/verify-reference.mjs
```

They verify adapter/API mechanics only. An actual Ollama example is opt-in:

```sh
ARCANAI_OLLAMA_ENDPOINT=http://127.0.0.1:11434 \
ARCANAI_MODEL=your-installed-model \
node node_modules/arcanai/examples/sdk/ollama.mjs
```

The operator must provision that exact model/service. Provider authorization,
resource policy and any charges remain operator-owned.

## Optional embedded model runtime

Only users of owned Transformers.js loading need its explicit optional peer:

```sh
npm install @huggingface/transformers@4.3.2
```

Use `arcanai/plugins/transformersjs` with a reviewed runtime card. Its public loader
types refer to that SDK, so TypeScript consumers of this provider also install the
peer. Its strict NodeNext declarations currently have upstream blockers; see the
[support matrix](SUPPORT.md#typescript-profiles) before adopting that type profile.
HTTP and Pi-only consumers can run without it. Version 4.3.2 is the verified
adapter dependency; other versions require compatibility review. Loading a model
can access operator-configured caches/network; installation does not qualify a
model/device, guarantee native binaries or authorize downloads. Native runtime and
weights have their own platform/licensing requirements.

## Pi candidate pair

The Pi artifact uses an **exact matching registry SDK version**, not a Git URL.
Before either is published, install the reviewed pair into a small host project.
The local override is deliberately consumer-only; it does not change the artifacts:

```json
{
  "private": true,
  "type": "module",
  "dependencies": {
    "arcanai": "file:/absolute/bundle/arcanai-0.1.0-rc.1.tgz",
    "@arcanai/pi-integration": "file:/absolute/bundle/arcanai-pi-integration-0.1.0-rc.1.tgz"
  },
  "overrides": { "arcanai": "$arcanai" }
}
```

Run `npm install --ignore-scripts`. For pnpm replace `overrides` with
`"pnpm": {"overrides": {"arcanai": "file:/absolute/bundle/arcanai-0.1.0-rc.1.tgz"}}`
and run `pnpm install --ignore-scripts`. This explicit unpublished-candidate mapping
is exercised by release verification. After approved publication, normal exact
registry versions replace local paths and the temporary override can be removed.

Pi 1.10.0 is an exact peer dependency and remains independent of the SDK. With that
Pi installation available, register the installed package directory:

```sh
pi install "$PWD/node_modules/@arcanai/pi-integration"
```

Pi local package discovery expects a directory, not a binary tarball treated as an
extension file. Configure `PI_ARCANAI_CONFIG` to an absolute operator-reviewed file
and use `/arcanai-select POLICY`. The package README describes evidence digests,
credentials, policies, pricing, accounting warnings and blocked cache/budget paths.
The packaged `examples/demo-server.mjs` and `examples/session.mjs` demonstrate actual
Pi sessions against synthetic protocol fixtures; run them in separate terminals.
Do not treat their prices, token numbers or responses as real model evidence.

## Reviewed Git consumers and migration

Existing consumers may keep their reviewed public Git SDK commit and prepare-build
workflow. This release does not change BML/Aether pins or historical evidence.
Source checkout manifests remain private and retain build/prepare scripts; staged
review manifests are versioned, script-free candidates that retain `private: true`. These are explicit
development and distribution boundaries, not two runtime implementations.

When upgrading, pin the candidate/version, preserve the lockfile and previous
working artifact, run your own card/provider/lifecycle/permission tests and inspect
capability/usage differences. Update Pi and its exact SDK together when required by
its manifest. Never edit model cards, discard evidence or silently substitute an
adapter to make an upgrade pass. Roll back by restoring the previous dependency/
lockfile/artifact; canceled or ambiguously billed requests are not automatically
safe to replay. Breaking data/API changes require a documented version/migration.
