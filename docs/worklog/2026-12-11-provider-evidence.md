# Provider reasoning and evidence correction

BML PR33 retained a Qwen4 SSE response containing separate reasoning and two native
Wikipedia calls. ArcanAI already represented native call arrays; the correction
preserves that contract and adds fragment observations, reported token splits,
provider timings and failure-prefix retention. BML still owns authorization and
tool execution. No model artifacts or deployments are changed by this PR.

Three focused regression tests failed against main before implementation (retained
in `2026-12-11-reasoning-before.txt`). Tests replay the original two-call response,
exercise unknown usage splits, malformed streams/identifiers/history, credential
redaction, opt-in payload capture, independent limits, snapshot isolation and
recovery. `npm test` runs existing plugin, Node and browser-neutral contract tests.
The live BML integration and extended evaluations follow the merged dependency;
this PR alone does not establish live deployment behavior or model qualification.

A legacy Transformers.js whitespace estimate is retired: parsed reasoning-token
usage is unavailable without tokenizer evidence. Optional-field consumers remain
compatible; scores relying on that estimate must not treat it as a measured split.
