import { createAssistantMessageEventStream } from '@earendil-works/pi-ai';
import { digest, select } from './selection.mjs';
import { validateConfiguration } from './config.mjs';
import { registerRuntime, observeAvailability } from './runtime.mjs';
import { accounting, hasCacheHistory } from './accounting.mjs';
import { toArcanAI } from './messages.mjs';

export function createIntegration(input, { fetcher = fetch, env = process.env, report = () => {}, warn = () => {}, accountingHistory } = {}) {
  const { config, catalog, pricing, taskCosts } = validateConfiguration(structuredClone(input.config), structuredClone(input.catalog), structuredClone(input.pricing), structuredClone(input.taskCosts));
  const registered = registerRuntime(config, env, fetcher);
  const capabilities = () => Object.fromEntries(config.candidates.map(c => {
    try { return [c.id, registered.sdk.capabilities(c.card)]; }
    catch (cause) { return [c.id, { error: cause.message }]; }
  }));
  let activePolicy;
  async function decision(policyId, signal) {
    const policy = config.policies.find(p => p.id === policyId);
    if (!policy) throw new Error(`Unknown selection policy: ${policyId}`);
    const availability = {};
    for (const c of config.candidates) {
      signal?.throwIfAborted();
      availability[c.id] = c.authorized ? await observeAvailability(registered.instances.get(c.card.execution.instance), c.card.execution.model,
        { signal, timeoutMs: config.availabilityTimeoutMs, fetcher }) : { status: 'denied', reason: 'Not operator-authorized; no inventory query performed' };
    }
    const result = select({ catalog, candidates: config.candidates, policy, capabilities: capabilities(), availability, taskCosts });
    report({ type: 'selection', ...result });
    return result;
  }
  function models() {
    return config.candidates.filter(c => c.authorized).map(c => {
      const view = registered.sdk.capabilities(c.card), price = pricing.snapshots.find(p => p.id === c.pricingId && p.revision === c.pricingRevision), rates = price?.kind === 'api' && price.currency === 'USD' && Date.parse(price.provenance.effectiveFrom) <= Date.now() && (price.provenance.effectiveUntil === null || Date.now() < Date.parse(price.provenance.effectiveUntil)) ? price.apiRates : undefined;
      return { id: c.id, name: `${c.id} (ArcanAI; accounting may be incomplete)`, api: 'arcanai-pi-v1',
        provider: config.providerId, baseUrl: 'arcanai://explicit-instance', input: ['text'], reasoning: false,
        contextWindow: view.limits.allocatedContext ?? 0, maxTokens: Math.min(view.limits.maxOutputTokens ?? 0, c.card.execution.options?.maxTokens ?? Infinity),
        // Pi requires numbers. Unknown rates are visibly labeled and never used by our selector/estimator.
        cost: { input: rates?.inputPerMillion ?? 0, output: rates?.outputPerMillion ?? 0,
          cacheRead: rates?.cachedInputPerMillion ?? 0, cacheWrite: rates?.cacheWritePerMillion ?? 0 } };
    }).filter(m => m.contextWindow > 0 && m.maxTokens > 0);
  }
  function streamSimple(model, context, options = {}) {
    const stream = createAssistantMessageEventStream();
    const message = { role: 'assistant', content: [], api: 'arcanai-pi-v1', provider: config.providerId, model: model.id,
      timestamp: Date.now(), stopReason: 'pending', usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0,
        cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } }, diagnostics: [] };
    const run = async () => {
      let terminal, request, candidate;
      const blocks = new Map();
      const secrets = config.instances.flatMap(i => i.apiKeyEnv ? [options.env?.[i.apiKeyEnv] ?? env[i.apiKeyEnv]] : []).filter(v => typeof v === 'string' && v.length > 0);
      const causeRecord = (cause, depth = 0) => {
        let text = String(cause?.message ?? cause);
        for (const secret of secrets) text = text.replaceAll(secret, '[redacted]');
        return { name: cause?.name ?? 'ThrownValue', code: typeof cause?.code === 'string' || typeof cause?.code === 'number' ? cause.code : null,
          message: text.slice(0, 1024), truncated: text.length > 1024,
          ...(depth < 2 && cause?.cause ? { cause: causeRecord(cause.cause, depth + 1) } : {}) };
      };
      const recordLocal = (stage, cause) => message.diagnostics.push({ type: 'arcanai-integration-cause', timestamp: Date.now(), details: { stage, cause: causeRecord(cause) } });
      const endBlocks = () => {
        for (const [kind, index] of blocks) {
          const block = message.content[index];
          stream.push(kind === 'text' ? { type: 'text_end', contentIndex: index, content: block.text, partial: message }
            : { type: 'thinking_end', contentIndex: index, content: block.thinking, partial: message });
        }
        blocks.clear();
      };
      try {
        if (!activePolicy) throw new Error('Run /arcanai-select <policy> first; manual model choice does not bypass selection policy');
        candidate = config.candidates.find(c => c.id === model.id);
        if (!candidate?.authorized || !models().some(m => m.id === candidate.id)) throw new Error('Model is not explicitly authorized with known runtime limits');
        const history = [...context.messages, ...(accountingHistory?.() ?? [])];
        if (hasCacheHistory(history)) throw new Error('Pi cache-history accounting path is blocked; cached session history requires unavailable cache-write accounting');
        const result = await decision(activePolicy, options.signal);
        const assessment = result.candidates.find(c => c.id === candidate.id);
        // Revalidation never silently substitutes a different profile in an existing conversation.
        if (!assessment?.eligible) throw new Error(`Selected profile no longer eligible: ${JSON.stringify(assessment?.rejected)}`);
        for (const key of ['reasoning', 'thinkingBudgets', 'deferred', 'samplingParams', 'websocketConnectTimeoutMs', 'metadata'])
          if (options[key] !== undefined && options[key] !== false) throw new Error(`Unsupported Pi option: ${key}`);
        if (options.transport && !['auto', 'sse'].includes(options.transport)) throw new Error('Unsupported Pi transport');
        if (options.toolChoice && !['auto', 'none'].includes(options.toolChoice)) throw new Error('Unsupported tool choice');
        const { messages, tools } = toArcanAI(context);
        const view = registered.sdk.capabilities(candidate.card);
        const required = [...new Set([...config.policies.find(p => p.id === activePolicy).requiredCapabilities, 'text',
          ...(tools.length && options.toolChoice !== 'none' ? ['toolCalls'] : []), ...(messages.some(m => m.role === 'tool') ? ['toolContinuation'] : [])])];
        for (const name of required) if (view.features[name]?.effective !== 'supported') throw new Error(`Required capability ${name} is ${view.features[name]?.effective ?? 'unknown'}`);
        const limit = Math.min(view.limits.maxOutputTokens, candidate.card.execution.options?.maxTokens ?? Infinity);
        const maxTokens = options.maxTokens ?? limit;
        if (!Number.isSafeInteger(maxTokens) || maxTokens <= 0 || maxTokens > limit || maxTokens !== candidate.card.execution.options?.maxTokens) throw new Error('Requested output exceeds approved allocation');
        const instance = registered.instances.get(candidate.card.execution.instance);
        const requestFetch = async (url, init = {}) => {
          let body = init.body;
          if (body && options.onPayload) {
            const original = JSON.parse(body);
            let changed;
            try { changed = await options.onPayload(structuredClone(original), model); }
            catch (cause) { recordLocal('payload-observer', cause); throw cause; }
            if (changed !== undefined) {
              if (!changed || changed.model !== original.model || digest(changed.tools ?? null) !== digest(original.tools ?? null))
                throw new Error('Payload replacement cannot substitute model or change the authorized tool definitions');
              const output = instance.plugin === 'ollama' ? changed.options?.num_predict : changed.max_tokens;
              if (output !== maxTokens) throw new Error('Payload replacement cannot change the approved output allocation');
              body = JSON.stringify(changed);
            }
          }
          const headers = new Headers(init.headers);
          for (const [key, value] of Object.entries(options.headers ?? {})) {
            if (/^(authorization|host)$/i.test(key)) throw new Error('Caller headers cannot replace instance authorization or host');
            if (value === null) headers.delete(key); else headers.set(key, value);
          }
          const response = await (options.fetch ?? fetcher)(url, { ...init, headers, body });
          try { await options.onResponse?.({ status: response.status, headers: Object.fromEntries(response.headers) }, model); }
          catch (primary) {
            recordLocal('response-observer', primary);
            try { await response.body?.cancel(); }
            catch (cleanup) { recordLocal('response-cleanup', cleanup); throw new AggregateError([primary, cleanup], 'Pi response observer failed and response cleanup failed', { cause: primary }); }
            throw primary;
          }
          return response;
        };
        const runtime = registerRuntime(config, { ...env, ...options.env }, requestFetch);
        request = { card: candidate.card, messages,
          options: { ...(options.temperature !== undefined ? { temperature: options.temperature } : {}), maxTokens },
          providerOptions: tools.length && options.toolChoice !== 'none' ? { tools } : {},
          requiredCapabilities: required, signal: options.signal,
          timers: { totalMs: options.timeoutMs ?? 120000, idleMs: 60000 },
          limits: { maxToolCalls: 32, maxOutputBytes: 1024 * 1024, maxReasoningBytes: 1024 * 1024 } };
        stream.push({ type: 'start', partial: message });
        for await (const event of runtime.sdk.stream(request)) {
          try { await options.onProviderStreamEvent?.(structuredClone(event), model); }
          catch (cause) { recordLocal('stream-observer', cause); throw cause; }
          if (event.type === 'text-delta' || event.type === 'reasoning-delta') {
            const kind = event.type === 'text-delta' ? 'text' : 'thinking';
            if (!blocks.has(kind)) {
              const index = message.content.length;
              blocks.set(kind, index);
              message.content.push(kind === 'text' ? { type: 'text', text: '' } : { type: 'thinking', thinking: '' });
              stream.push({ type: `${kind}_start`, contentIndex: index, partial: message });
            }
            const index = blocks.get(kind), block = message.content[index];
            block[kind === 'text' ? 'text' : 'thinking'] += event.text;
            stream.push({ type: `${kind}_delta`, contentIndex: index, delta: event.text, partial: message });
          } else if (event.type === 'completed' || event.type === 'failed') terminal = event.result;
          // Tool deltas are never executable. Completed calls are withheld until the entire result is validated.
        }
        if (!terminal) throw new Error('ArcanAI stream ended without an authoritative terminal result');
        message.rawStopReason = terminal.finishReason;
        const counts = accounting(terminal, pricing.snapshots.find(p => p.id === candidate.pricingId && p.revision === candidate.pricingRevision), history);
        message.usage = counts.usage;
        message.diagnostics.push({ type: 'arcanai-accounting', timestamp: Date.now(), details: {
          exact: counts.exact, estimatedCost: counts.estimatedCost, reportedCharge: counts.reportedCharge, pricing: counts.pricing, placeholders: counts.placeholders,
          warning: counts.warning, status: terminal.status, outputStatus: terminal.outputStatus ?? null, finishReason: terminal.finishReason ?? null, refusal: terminal.refusal ?? null, structuredOutput: terminal.structuredOutput ?? null, error: terminal.error ?? null,
        } });
        report({ type: 'accounting', candidate: candidate.id, executionId: terminal.executionId, ...counts, usage: undefined });
        if (counts.incomplete || counts.placeholders.length) warn(counts.warning);
        if (terminal.status !== 'success') throw new Error(`ArcanAI ${terminal.status}: ${terminal.error?.code ?? 'unknown'}: ${terminal.error?.message ?? 'No diagnostic supplied'}`);
        if (counts.problems.length) throw new Error(`Pi accounting path blocked: ${counts.problems.join('; ')}`);
        if (!terminal.outputStatus && !['stop', 'length', 'tool_calls', 'eos', 'end_turn'].includes(terminal.finishReason))
          throw new Error('Completion status is unverified; cannot label the Pi turn complete');
        if (terminal.outputStatus === 'refused') throw new Error(`Model refused the request: ${terminal.refusal ?? 'No refusal detail supplied'}`);
        if (terminal.structuredOutput && !['valid','tool-call'].includes(terminal.structuredOutput.status)) throw new Error(`Structured-output contract was not satisfied: ${terminal.structuredOutput.status}`);
        if (terminal.toolCalls?.some(call => !tools.some(t => t.function.name === call.name))) throw new Error('Model proposed a tool outside this Pi request');
        if (options.toolChoice === 'none' && terminal.toolCalls?.length) throw new Error('Provider proposed a tool when Pi disabled tool selection');
        endBlocks();
        for (const call of terminal.outputStatus === 'incomplete' || terminal.finishReason === 'length' ? [] : terminal.toolCalls ?? []) {
          if (!tools.some(t => t.function.name === call.name)) throw new Error('Model proposed a tool outside this Pi request');
          const index = message.content.length;
          const toolCall = { type: 'toolCall', ...call };
          message.content.push(toolCall);
          stream.push({ type: 'toolcall_start', contentIndex: index, partial: message });
          stream.push({ type: 'toolcall_delta', contentIndex: index, delta: JSON.stringify(call.arguments), partial: message });
          stream.push({ type: 'toolcall_end', contentIndex: index, toolCall, partial: message });
        }
        message.rawStopReason = terminal.finishReason;
        message.stopReason = terminal.outputStatus === 'incomplete' || terminal.finishReason === 'length' ? 'length'
          : terminal.toolCalls?.length ? 'toolUse' : 'stop';
        stream.push({ type: 'done', reason: message.stopReason, message });
      } catch (cause) {
        recordLocal('request', cause);
        endBlocks();
        if (!message.diagnostics.some(d => d.type === 'arcanai-accounting')) {
          const unavailable = accounting({}, undefined, []);
          message.diagnostics.push({ type: 'arcanai-accounting', timestamp: Date.now(), details: { exact: unavailable.exact, estimatedCost: unavailable.estimatedCost, reportedCharge: unavailable.reportedCharge, placeholders: unavailable.placeholders, warning: unavailable.warning } });
          // The persistent diagnostic above survives even if a UI callback is unavailable.
          // Startup and successful-response warnings cover the display-only accounting contract.
        }
        message.stopReason = options.signal?.aborted || terminal?.status === 'cancelled' ? 'aborted' : 'error';
        message.errorMessage = causeRecord(cause).message;
        message.diagnostics.push({ type: 'arcanai-failure', timestamp: Date.now(), details: {
          status: terminal?.status ?? 'setup-failure', code: terminal?.error?.code ?? null, category: terminal?.error?.category ?? null,
          retryable: terminal?.error?.retryable ?? null, executionId: terminal?.executionId ?? null,
        } });
        stream.push({ type: 'error', reason: message.stopReason, error: message });
      } finally { stream.end(); }
    };
    // run handles all expected errors and always resolves the Pi terminal result.
    void run();
    return stream;
  }
  return { config, catalog, decision, models, streamSimple,
    clearPolicy() { activePolicy = undefined; },
    activatePolicy(id) { if (!config.policies.some(p => p.id === id)) throw new Error('Unknown policy'); activePolicy = id; },
    provider() { return { name: 'ArcanAI (explicit operator registration)', api: 'arcanai-pi-v1',
      apiKey: 'arcanai-operator-configured', baseUrl: 'arcanai://explicit-instance', models: models(), streamSimple }; } };
}
