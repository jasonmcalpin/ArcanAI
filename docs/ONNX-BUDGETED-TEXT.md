# Opt-in budgeted Transformers.js text execution

`execution.runtime.contextTokens` opts a loaded local text runtime into exact
prepared-input accounting, no tokenizer truncation, context reservation before
generation, and exact output-ID accounting. The allocation must be a positive
integer no larger than the loaded model's observed `max_position_embeddings`
(or nested text configuration). Unavailable capacity refuses initialization and
disposes the loaded model; compound disposal failures preserve both causes.

The same ArcanAI-owned serializer and untruncated tokenizer prepare the IDs counted
by `runtime.countPreparedInput(messages, tokenizerOptions)` and those submitted
to the existing Transformers.js model. This is the existing provider runtime,
not a separate host inference engine. Tools and reasoning controls retain the
card's tokenizer options for pipeline and direct-model text paths. Explicit
truncation/length overrides fail. Input plus reserved output must fit the declared
context. Outputs are measured from generated ID tensor length, including any EOS
ID, separately from decoded visible text. Usage records both input and output.

The option is additive. Unbudgeted runtime paths and their historical streaming
usage remain unchanged. Budgeted vision requests are explicitly unsupported until
image-token accounting exists. This does not establish hardware residency,
quantization fidelity, model quality, sandboxing, or a model's long-context quality.
The host owns its resource limits, cancellation, inventory, request deadlines and
benchmark acceptance rules. Existing provider serialization and recovery ownership
are retained.

Verification: `npm test` includes rejected overflow without model dispatch, exact
ID use, thinking-option propagation, actual usage, full output allocation followed
by another request, thrown generation followed by another request, cancellation
before/during generation followed by another request, truncation rejection and
initialization disposal. Hardware/backend availability needs a separate live check.
