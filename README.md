# ArcanAI

**Host-independent model inference through explicitly registered, replaceable provider plugins.**

**Status:** An implemented but unpublished TypeScript/JavaScript SDK with a canonical execution-card schema, `generate()` / `stream()`, supervision, bounded host execution policy, Ollama and Transformers.js plugins, an OpenAI-compatible local HTTP plugin, and direct OpenAI Responses, Anthropic Messages and scoped Gemini GenerateContent plugins. Those capabilities have automated tests; this is **not** evidence that every supported model, device, browser, or provider has been runtime-qualified. See [implementation status](docs/IMPLEMENTATION-STATUS.md).

## Destination

ArcanAI is the model-execution layer for Aether, Browser Model Lab (BML), and other applications. It normalizes **one inference invocation**, not an agent task. A host supplies the model card and explicitly registered provider instance; the plugin owns its provider protocol or embedded model runtime.

```text
Aether / BML / application
      │ reviewed model execution card + messages + invocation options
      ▼
ArcanAI SDK  —  validation, registration, streaming, cancellation, diagnostics
      │
      ├── Embedded model plugin: Transformers.js (headless Node first)
      ├── Local service plugin: Ollama
      ├── Compatible HTTP plugin: selected llama.cpp/LM Studio services
      ├── Hosted plugins: OpenAI Responses, Anthropic Messages, Gemini text
      └── Reviewed separately: Gemini continuation, WebLLM and Bedrock
```

**Primary execution target for local agent work:** headless Node.js on the developer's machine (macOS first), using small models through Transformers.js or models exposed by a locally running Ollama service. The browser-neutral core and possible browser/WebGPU inference remain useful for BML and web applications, but a browser runtime is **not required for Aether's file and tool workflows**. Node/CPU and Node/WebGPU model support depend on the installed runtime, model and actual hardware; browser support is not inferred from TypeScript compatibility.

A model provider can be embedded, local over HTTP, or remote. Environment (Node/browser), transport, backend, model identity, requested capabilities and host policy are different concerns. Plugins own protocol translation, supported modalities, initialization and cleanup. A new provider should not require provider-name switches in ArcanAI core.

## Implemented interfaces and plugins

- **Core:** `createArcanAI()`, explicit `register({ id, plugin, defaults?, capabilities?, limits? })`, `generate({ card, messages, ... })`, `stream({ card, messages, ... })`. `card` is a **validated execution-card object**, not an automatically looked-up card ID.
- **Cards:** `parseModelCard()` and host-selected Node `readModelCards({ root, path })` through `arcanai/node/cards`; browser hosts load JSON through their own asset mechanism.
- **Ollama:** `arcanai/plugins/ollama` uses native Ollama `/api/chat` streaming. The host must start/configure Ollama and provide its endpoint.
- **Transformers.js:** `arcanai/plugins/transformersjs` provides `loadTransformersJsInstance(card)`, model initialization, supported runtime profiles, inference and disposal. Model asset loading follows the installed Transformers.js runtime's configuration; ArcanAI is not a dependency/model installer.
- **Compatible HTTP:** `arcanai/plugins/openai-compatible` targets operator-configured compatible Chat Completions endpoints.
- **OpenAI and Anthropic:** `arcanai/plugins/openai` and `arcanai/plugins/anthropic` translate their independent hosted streaming APIs. API keys, model access and pricing belong to the operator.
- **Gemini:** `arcanai/plugins/gemini` provides stateless text GenerateContent SSE, separate thought summaries and reported usage, JSON/schema output, cancellation and recovery. Assistant/tool history is explicitly unsupported; see the [provider ecosystem review](docs/PROVIDER-ECOSYSTEM.md).
- **Local acceptance:** `npm run smoke:node:transformers -- --card /path/to/card.json` runs a real model only when the target host has suitable weights and runtime support; CI does not establish Mac hardware compatibility.

```ts
import { createArcanAI, parseModelCard } from "arcanai";
import { ollamaPlugin } from "arcanai/plugins/ollama";

const runtime = createArcanAI("off");
runtime.register({
  id: "mac-ollama",
  plugin: ollamaPlugin({ endpoint: "http://127.0.0.1:11434" })
});
const card = parseModelCard({
  schemaVersion: "1.0",
  id: "my-model",
  execution: {
    plugin: "@arcanai/plugin-ollama",
    instance: "mac-ollama",
    model: "qwen3:4b",
    options: { maxTokens: 256 }
  }
});
const result = await runtime.generate({
  card,
  messages: [{ role: "user", content: "Hello" }]
});
```

This example presumes the specified model is available in the host's Ollama instance. The project does not provision it.

## Ownership and explicit exclusions

- **ArcanAI:** model-card execution semantics, registered providers, generation/streaming events, cancellation propagation and diagnostics.
- **Provider plugins:** provider options, protocols, model runtime loading/tokenization/preprocessing, availability and owned resource cleanup.
- **Aether:** agent/tool loops, file access, subprocesses, skills, permissions, run persistence and recovery.
- **Pantheon:** task planning, scheduling, model selection policy, approval, verification and completion.
- **BML:** model qualification, scoring, benchmark artifacts and measured capability evidence.

ArcanAI does **not** install packages, install/start models or services, auto-register plugins, retry ambiguous provider requests, manage durable agent jobs, execute model-requested tools, or provide an OS sandbox. Cards are data, not executable instructions or permissions.

OpenAI-compatible HTTP, direct OpenAI Responses and direct Anthropic Messages adapters are implemented and contract-tested. Gemini text GenerateContent is implemented; Gemini Interactions, signed continuation and broader multimodal support remain planned: the current canonical message contract cannot yet preserve all Gemini continuation/thought-signature metadata needed for faithful stateless agent-tool loops. Consumer ChatGPT/Claude subscriptions must not be assumed to authorize use of the corresponding provider APIs. In browsers, provider secrets must remain outside client bundles.

## Development and reference documents

```sh
npm ci
npm run build
npm test
```

- [Authoritative ArcanAI / BML development roadmap](docs/DEVELOPMENT-ROADMAP.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Provider inventory and verification scope](docs/PROVIDER-INVENTORY.md)
- [Plugin authoring and conformance](docs/PLUGIN-AUTHORING.md)
- [Public and plugin contracts](docs/CONTRACTS.md)
- [Accepted decisions](docs/DECISIONS.md)
- [Implemented vs planned capabilities](docs/IMPLEMENTATION-STATUS.md)
- [Consuming from another project](docs/CONSUMING.md)
- [Engineering guidance](docs/ENGINEERING-GUIDANCE.md)

The same canonical execution cards and provider plugins should serve BML, Aether and future hosts. Hosts choose where cards live; no default `models/` or `testing/` directory is imposed by ArcanAI.

Structured output: [portable contracts, provider differences and validation](docs/STRUCTURED-OUTPUT.md).

## External consumer integrations

The separately installable [Pi integration](integrations/pi/README.md) combines
operator-pinned BML evidence and effective ArcanAI execution capabilities. Its Pi
dependencies and consumer policies stay outside the SDK package and workspaces.
