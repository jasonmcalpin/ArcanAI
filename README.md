# ArcanAI

Host-independent model inference through explicitly registered provider plugins.
ArcanAI normalizes one invocation. Your host owns authorization, tool execution,
selection policy, retries, durable jobs and model/provider provisioning.

**Release status:** WP9 prepares `arcanai@0.1.0-rc.1` and
`@arcanai/pi-integration@0.1.0-rc.1` artifacts for review. They are **not published**.
The SDK and Pi integration remain **UNLICENSED pending intellectual property
review**. MIT is the preferred intended license, not an authorized grant. Both
source packages and staged review artifacts retain `private: true`; the release
plan and receipts record the publication hold.
Registry name/scope ownership and explicit publication approval remain required.
Check [release management](docs/RELEASES.md) and [release plan](https://github.com/jasonmcalpin/ArcanAI/blob/main/release/plan.json) for licensing
and release blockers before distributing or publishing a candidate.

## Install a verified candidate

Download/extract a reviewed CI artifact bundle, inspect `manifest.json` and verify
its checksums and successful consumer-verification receipts. The package is already
built; installation requires no compiler or dependency lifecycle script:

```sh
npm install --ignore-scripts /absolute/bundle/arcanai-0.1.0-rc.1.tgz
# Or: pnpm add --ignore-scripts /absolute/bundle/arcanai-0.1.0-rc.1.tgz
```

These are local candidate paths, not registry publication claims. See
[installation](docs/INSTALLATION.md) for SDK/Pi pairs, offline prerequisites,
optional Transformers.js, Git compatibility and upgrades. HTTP-only users do not
need model weights or the optional embedded runtime.

## First invocation

```js
import { createArcanAI, parseModelCard } from 'arcanai';
import { ollamaPlugin } from 'arcanai/plugins/ollama';

const engine = createArcanAI('off');
engine.register({ id: 'local', plugin: ollamaPlugin({
  endpoint: process.env.ARCANAI_OLLAMA_ENDPOINT,
}) });
const card = parseModelCard({ schemaVersion: '1.0', id: 'my-card', execution: {
  plugin: '@arcanai/plugin-ollama', instance: 'local',
  model: process.env.ARCANAI_MODEL, options: { maxTokens: 128 },
} });
const result = await engine.generate({ card,
  messages: [{ role: 'user', content: 'Hello' }],
  timers: { totalMs: 30000, idleMs: 10000 },
});
if (result.status !== 'success') throw new Error(JSON.stringify(result.error));
console.log(result.text);
```

Supply an already configured endpoint and model. This does not start a service,
install weights or grant tools. Execution success alone does not establish a
complete, correct or qualified answer; inspect `outputStatus` and structured-output
assessment when applicable. Missing usage is unavailable, not zero.

For a working example with **no model/service/credential**, run the packaged
`examples/sdk/quickstart.mjs` or `examples/sdk/streaming.mjs`. They use deterministic
adapter fixtures and are not model benchmarks. `examples/sdk/ollama.mjs` is an
explicit opt-in live example; it requires the two environment values above.

## Public interfaces

| Import | Purpose |
| --- | --- |
| `arcanai` | Engine, cards, types, capabilities, structured validation, errors and tool history |
| `arcanai/node/cards` | Explicit host-selected filesystem card loading; Node only |
| `arcanai/conformance` | Provider contract checks and scoped reports; no model qualification |
| `arcanai/plugins/ollama` | Native Ollama `/api/chat` |
| `arcanai/plugins/openai-compatible` | Reviewed compatible Chat Completions subset |
| `arcanai/plugins/openai` | Direct OpenAI Responses |
| `arcanai/plugins/anthropic` | Direct Anthropic Messages |
| `arcanai/plugins/gemini` | Scoped stateless text GenerateContent |
| `arcanai/plugins/transformersjs` | Injected or owned Transformers.js model runtime |

Providers remain separately authored modules bundled under these compatible
subpaths. Internal `@arcanai/plugin-*` IDs identify adapters; they are **not a
promise of separately published npm packages**. Hosts explicitly import/register
instances. [Support matrix](docs/SUPPORT.md) distinguishes tested contracts,
optional runtimes and live/hardware verification gaps.

## Pi integration

The separately installable [Pi package](https://github.com/jasonmcalpin/ArcanAI/blob/main/integrations/pi/README.md) combines BML
behavior evidence with ArcanAI effective capabilities. Pi owns policy and tool
permissions. Neither SDK nor BML depends on Pi. Local release-bundle installation,
configuration, examples and its accounting limitations are documented in
[installation](docs/INSTALLATION.md#pi-candidate-pair). Registry installation is a
future post-approval step, not performed by WP9.

## Reference and development

- [API reference](docs/API.md), [contracts](docs/CONTRACTS.md),
  [structured output](docs/STRUCTURED-OUTPUT.md), [plugin authoring](docs/PLUGIN-AUTHORING.md).
- [Installation/upgrades](docs/INSTALLATION.md), [release process](docs/RELEASES.md),
  [support matrix](docs/SUPPORT.md), [implementation status](docs/IMPLEMENTATION-STATUS.md).
- [Architecture](docs/ARCHITECTURE.md) and the authoritative
  [development roadmap](https://github.com/jasonmcalpin/ArcanAI/blob/main/docs/DEVELOPMENT-ROADMAP.md).

```sh
npm ci
npm test
npm run release:test
npm run release:prepare
# Use the output bundle path printed by preparation:
npm run release:verify -- --bundle /absolute/bundle --manager npm
npm run release:verify -- --bundle /absolute/bundle --manager pnpm
```

Preparation requires a clean reviewed checkout (or explicitly non-release
`--allow-dirty` verification), standard registry access, Git, Node, npm and tar.
It creates immutable local artifacts and receipts. No command above publishes,
registers providers, calls paid services or loads models. Existing reviewed Git
consumers remain supported; no BML pins, scores or historical artifacts are migrated.
