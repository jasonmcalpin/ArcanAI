# Embedding-provider assessment — WP6 review follow-up

Decision: **defer embedding execution support**. The existing `embeddings`
capability name is metadata, not an implemented embedding operation. `ModelPlugin`
and the SDK expose generation/streaming, not an embedding request/result API;
all six bundled descriptors explicitly mark embedding integration unsupported.
This is not a statement that the underlying providers or models lack embeddings.
No descriptor, consumer, retrieval policy or production configuration changes here.

## Existing consumer requirements inspected

Read-only review after refreshing remotes on 2026-12-14; the inspected consumer
checkouts match their merged default branches. Links identify the exact source
revision rather than treating roadmap aspirations as installed capabilities.

| Consumer / source | Actual execution contract | Consequence |
| --- | --- | --- |
| [AI Gateway `d729f1f`: MemoryRetriever](https://github.com/jasonmcalpin/ai-gateway/blob/d729f1f69253d841fe0b309db16b08274bbf64e8/src/runtime/memory/memory-retrieval.ts), [deterministic adapter](https://github.com/jasonmcalpin/ai-gateway/blob/d729f1f69253d841fe0b309db16b08274bbf64e8/src/adapters/memory/deterministic-memory-retriever.ts), [composition](https://github.com/jasonmcalpin/ai-gateway/blob/d729f1f69253d841fe0b309db16b08274bbf64e8/src/actor-service-composition.ts) | Read-only retrieval within an already-authorized actor instance, exact filters and hard item/byte budgets; selected adapter orders by retention, update time and stable ID. No query-vector or embedding-provider dependency. | Existing requirement is already satisfied by deterministic retrieval. No required embedding operation is missing from this consumer path. Its [architecture](https://github.com/jasonmcalpin/ai-gateway/blob/d729f1f69253d841fe0b309db16b08274bbf64e8/docs/architecture/actor-runtime-assessment.md) explicitly leaves embeddings/vector indexes behind a future retriever adapter and preserves namespace authorization. |
| [Taro `87db05e`: Pathfinder](https://github.com/jasonmcalpin/taro/blob/87db05efad6479c3da04a728afcf495c9f3d2a7e/src/services/pathfinder.ts), [semantic inference contract](https://github.com/jasonmcalpin/taro/blob/87db05efad6479c3da04a728afcf495c9f3d2a7e/src/models/semanticIngestion.ts), [directional reasoning provider](https://github.com/jasonmcalpin/taro/blob/87db05efad6479c3da04a728afcf495c9f3d2a7e/src/providers/openAiCompatibleDirectionalReasoningProvider.ts) | Lexical/fuzzy term overlap and graph/evidence relationships; semantic ingestion requests structured reconciliation/proposals, directional reasoning requests generation. Neither contract requests numerical vectors. | “Semantic” in the interface name does not imply embedding inference. No embedding dependency is required to fulfill these existing contracts. ArcanAI must not import Taro ontology, ranking or canonical-update policy. |
| [BML `16fd144`](https://github.com/jasonmcalpin/browser-model-lab/tree/16fd144bd68c08d8646ec816c3011ca22efbaa4a/src/benchmark) | Model generation, controlled tools, deterministic answer scoring and immutable evidence; no embedding execution path/test selection found in current source, scripts or package configuration. | An embedding-quality workload and metric contract are not established. Adding a vector endpoint would not itself qualify retrieval quality. Existing tests/evidence remain unchanged. |
| ArcanAI `2f27e546`: [types](../src/types.ts), [descriptors](../plugins), [conformance selection](../src/conformance/cases.json) | Optional capability vocabulary exists; execution and embedding-specific conformance are genuinely absent. | Preserve honest unsupported integration metadata. Do not add an unused API or route embedding requests through text generation. |

Searches covered consumer `src`, package configuration and applicable architecture
documents for embedding operations (`/embeddings`, `/api/embed`, `embedQuery`,
`embedDocument`, `feature-extraction`) as well as the actual retrieval/provider
interfaces above. This establishes the reviewed contracts, not the absence of
all private deployments or future needs. Consumer services were not exercised or
modified. No embedding model was loaded and no API credentials were requested.

## Provider availability does not establish a consumer requirement

[OpenAI embeddings](https://developers.openai.com/api/reference/resources/embeddings/methods/create),
[Ollama embed](https://docs.ollama.com/api/embed) and
[Gemini embeddings](https://docs.cloud.google.com/gemini/platform/models/embeddings/get-text-embeddings)
are distinct provider operations, with differing input, dimension, task and
truncation behavior. Protocol availability justifies future adapter candidates;
it does not authorize a new dependency, model installation or consumer upgrade.
No universal OpenAI-compatible embedding support is inferred for llama.cpp,
LM Studio, OpenRouter or Bedrock from their generation interfaces.

## Conditions for revisiting the deferral

A consumer owner should first establish a concrete query/document retrieval or
similarity workload and demonstrate where the existing deterministic contract is
insufficient. Then review a separate embedding invocation contract in ArcanAI:

- Stable model/revision, input ordering and batch association; explicit text or
  other modality scope, query/document task semantics and dimension controls.
- Bounded batch/input/vector sizes, finite numerical validation, context limits
  and explicit truncation policy; no silent input loss or dimensions inferred
  from unrelated models. Record normalization guarantees without assuming them.
- Provider-reported usage and timing, cancellation/timeouts, safe errors, cleanup
  and recovery; unavailable usage stays unavailable. Credentials and cost remain
  authorized by the host. Use scoped model/runtime capability evidence.
- Reusable embedding-specific conformance fixtures: ordering, dimensions, malformed
  vectors/counts, unsupported requests, cancellation and subsequent recovery.
  A new finite operation can extend the SDK; it must not become another generation
  engine, tool execution policy or model-quality benchmark.

Consumers retain ownership of chunking, vector index/storage, similarity/ranking,
namespace/tenant authorization, privacy/retention, cache invalidation and reindexing
when model/revision/dimension changes. BML would own any separately approved
retrieval-quality fixtures, metrics and qualification. These are prerequisites for
a future scoped implementation, not new requirements imposed on today's consumers.

No implementation is necessary for this review requirement: the required action
is this explicit, source-backed deferral. WP7 is not begun by the assessment.
