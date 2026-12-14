import {prepareStructuredOutput,structuredOutputResult,type StructuredOutputValidator} from "./structured-output/index.js";
import { discoverCapabilities, validatePluginDescriptor, validateCapabilityEvidence, validateLegacyCapabilities } from "./capabilities.js";
import { errorDetails } from "./errors.js";
import { ExecutionEvidence } from "./execution-evidence.js";
import { parseModelCard, validateOptions, validateProviderOptions } from "./cards.js";
import { ExecutionTimeoutError, supervise, validateTimers } from "./supervision.js";
import { executionLimits, requireCapabilities, enforceTokenLimit } from "./execution-policy.js";
import type {
  DiagnosticEvent, DiagnosticLevel, ExecutionEvent, GenerateRequest, GenerateResult,
  GenerationOptions, JsonRecord, Message, PluginExecutionContext, PluginInstance,
  PluginStreamEvent, ToolCall
} from "./types.js";

const LEVELS: DiagnosticLevel[] = ["off", "basic", "verbose", "trace"];

/** Adapt an execute-only plugin into the canonical streamed event lifecycle. */
async function* executeAsStream(
  run: NonNullable<PluginInstance["plugin"]["execute"]>,
  request: Parameters<NonNullable<PluginInstance["plugin"]["execute"]>>[0],
  context: PluginExecutionContext
): AsyncIterable<PluginStreamEvent> {
  const response = await run(request, context);
  if(response.refusal)yield {type:"refusal-delta",text:response.refusal};
  if (response.reasoning) yield { type: "reasoning-delta", text: response.reasoning };
  if (response.text) yield { type: "text-delta", text: response.text };
  yield {
    type: "completed",
    finishReason: response.finishReason,
    ...(response.outputStatus?{outputStatus:response.outputStatus}:{}),
    usage: response.usage,
    timings: response.timings,
    providerMetadata: response.providerMetadata
  };
}

export class ArcanAI {
  private readonly instances = new Map<string, PluginInstance>();
  constructor(private readonly maxDiagnostics: DiagnosticLevel = "trace") {
    if (!LEVELS.includes(maxDiagnostics)) throw new TypeError("invalid maximum diagnostic level");
  }

  register(instance: PluginInstance): void {
    if (!instance.id.trim() || !instance.plugin.id.trim()) throw new Error("instance and plugin IDs are required");
    if (!instance.plugin.stream && !instance.plugin.execute) {
      throw new Error("plugin must implement stream() or execute()");
    }
    if (this.instances.has(instance.id)) throw new Error(`duplicate instance ID: ${instance.id}`);
    if (instance.capabilities!==undefined) validateLegacyCapabilities(instance.capabilities);
    if (instance.plugin.descriptor) validatePluginDescriptor(instance.plugin.descriptor);
    for (const item of instance.capabilityEvidence ?? []) validateCapabilityEvidence(item);
    this.instances.set(instance.id, { ...instance, ...(instance.capabilityEvidence ? { capabilityEvidence: structuredClone(instance.capabilityEvidence) } : {}) });
  }

  listInstances(): ReadonlyArray<{ id: string; plugin: string }> {
    return [...this.instances.values()].map(x => ({ id: x.id, plugin: x.plugin.id }));
  }

  /** Read-only discovery; never loads a model or probes an endpoint. */
  capabilities(cardInput: unknown, instanceId?: string) {
    const card = parseModelCard(cardInput);
    const instance = this.instances.get(instanceId ?? card.execution.instance ?? '');
    if (!instance || instance.plugin.id !== card.execution.plugin) throw new Error('Matching plugin instance is not registered');
    return discoverCapabilities(instance,card);
  }

  /** generate and stream both use this single underlying execution path. */
  async generate(request: GenerateRequest): Promise<GenerateResult> {
    for await (const event of this.stream(request)) {
      if (event.type === "completed" || event.type === "failed") return event.result;
    }
    // The iterator only ends without a terminal event if a consumer forcibly closes it.
    throw new Error("ArcanAI stream terminated without a result");
  }

  async *stream(request: GenerateRequest): AsyncIterable<ExecutionEvent> {
    const startedAt = performance.now();
    let evidence: ExecutionEvidence | undefined;
    let structured: StructuredOutputValidator | undefined;
    const finish=(r:GenerateResult):GenerateResult=>{
      if(!structured)return r;
      const start=performance.now(),output=structuredOutputResult(structured,r);
      if(['valid','invalid-json','schema-mismatch'].includes(output.status))output.validationMs=performance.now()-start;
      return {...r,structuredOutput:output,...(r.timings?{timings:{...r.timings,totalMs:performance.now()-startedAt}}:{})};
    };
    const executionId = crypto.randomUUID();
    const card = parseModelCard(request.card);
    const timers = validateTimers(request.timers);
    const diagnostics: DiagnosticEvent[] = [];
    let diagnosticLimit = 256;
    const requestedLevel = request.diagnostics ?? "off";
    if (!LEVELS.includes(requestedLevel)) throw new TypeError("invalid diagnostic level");
    const level = LEVELS[Math.min(LEVELS.indexOf(requestedLevel), LEVELS.indexOf(this.maxDiagnostics))];
    const log = (severity: DiagnosticEvent["level"], source: string, message: string, data?: JsonRecord): void => {
      if (level === "off" || (level === "basic" && severity === "debug")) return;
      const event: DiagnosticEvent = {
        executionId, timestamp: new Date().toISOString(), level: severity, source, message,
        ...(data ? { data } : {})
      };
      if (diagnostics.length >= diagnosticLimit) return;
      diagnostics.push(structuredClone(event));
      try { request.onDiagnostic?.(structuredClone(event)); } catch { /* observers cannot affect inference */ }
    };
    const fail = (status: GenerateResult["status"], code: string, message: string, cause?: unknown): GenerateResult => {
      log("error", "arcanai", message);
      evidence?.failure(cause);
      return finish({ ...(evidence?.result(status,{code,message,...errorDetails(code,cause)}) ?? { executionId,status,error:{code,message} }),
        ...(level !== "off" ? { diagnostics:structuredClone(diagnostics) } : {}) });
    };

    const instanceId = request.instance ?? card.execution.instance;
    if (!instanceId) {
      yield { type: "failed", executionId, result: fail("unavailable", "INSTANCE_REQUIRED", "select a registered plugin instance") };
      return;
    }
    const instance = this.instances.get(instanceId);
    if (!instance || instance.plugin.id !== card.execution.plugin) {
      yield {
        type: "failed", executionId,
        result: fail("unavailable", "PLUGIN_NOT_FOUND", `card ${card.id} requires registered plugin ${card.execution.plugin} at instance ${instanceId}`)
      };
      return;
    }

    const limits = executionLimits(instance, request);
    diagnosticLimit = limits.maxDiagnosticEvents!;
    evidence = new ExecutionEvidence(executionId,limits,startedAt,request.captureReasoning!==false);

    const controller = new AbortController();
    const abort = () => controller.abort(request.signal?.reason);
    if (request.signal?.aborted) abort();
    else request.signal?.addEventListener("abort", abort, { once: true });
    const signal = controller.signal;
    let completed = false;

    try {
      if (signal.aborted) {
        completed = true;
        yield { type: "failed", executionId, result: fail("cancelled", "CANCELLED", "request cancelled before execution") };
        return;
      }

      const messages: Message[] = request.messages.map(message => {
        if (!["system", "developer", "user", "assistant", "tool"].includes(message.role)) {
          throw new TypeError("invalid message role");
        }
        if (message.toolCalls !== undefined) {
          if (message.role !== "assistant" || !Array.isArray(message.toolCalls) || !message.toolCalls.length ||
            message.toolCalls.some(call => !call || typeof call.id !== "string" || !call.id ||
              typeof call.name !== "string" || !call.name ||
              !call.arguments || typeof call.arguments !== "object" || Array.isArray(call.arguments)))
            throw new TypeError("toolCalls must be nonempty structured assistant tool calls");
          for (const call of message.toolCalls) validateProviderOptions(call.arguments, "message.toolCalls.arguments");
        }
        if (message.toolName !== undefined && (message.role !== "tool" ||
          typeof message.toolName !== "string" || !message.toolName.trim()))
          throw new TypeError("toolName must identify a tool-role message");
        if (typeof message.content === "string") return structuredClone(message);
        if (!Array.isArray(message.content) || message.content.length === 0) {
          throw new TypeError("message content must be text or a nonempty array of parts");
        }
        const parts = message.content.map(part => {
          if (!part || typeof part !== "object") throw new TypeError("invalid content part");
          if (part.type === "text" && typeof part.text === "string") {
            return { type: "text" as const, text: part.text };
          }
          if (part.type === "image" && part.source?.type === "url" && typeof part.source.url === "string" && part.source.url.trim()) {
            return { type: "image" as const, source: { type: "url" as const, url: part.source.url } };
          }
          throw new TypeError("unsupported content part; required image fields are source.type=url and source.url");
        });
        return structuredClone({ ...message, content: parts });
      });
      const options: GenerationOptions = {
        ...validateOptions(instance.defaults?.options),
        ...validateOptions(card.execution.options),
        ...validateOptions(request.options)
      };
      // A host ceiling must also bound cards that omit maxTokens: leaving the
      // field absent would delegate the generation limit to provider defaults.
      if (limits.maxTokens !== undefined && options.maxTokens === undefined)
        options.maxTokens = limits.maxTokens;
      enforceTokenLimit(options, limits);
      const providerOptions: JsonRecord = {
        ...validateProviderOptions(instance.defaults?.providerOptions),
        ...validateProviderOptions(card.execution.providerOptions),
        ...validateProviderOptions(request.providerOptions)
      };
      const outputSpec=request.structuredOutput??card.execution.structuredOutput;
      if(outputSpec!==undefined)structured=prepareStructuredOutput(outputSpec);
      const requiredCapabilities=[...(request.requiredCapabilities??[]),...(structured?.spec.mode==='native-schema'?['jsonSchema' as const]:structured?.spec.mode==='native-json'?['jsonMode' as const]:[])];
      const negotiation = requireCapabilities(instance, { ...request, card,requiredCapabilities }, options);
      if (negotiation) {
        yield { type: "failed", executionId, result: fail("unavailable", "UNSUPPORTED_CAPABILITY", negotiation) };
        return;
      }
      evidence.reserveCallIds(messages.flatMap(message=>(message.toolCalls??[]).map(call=>call.id)));
      evidence.prepared();
      log("info", "arcanai", "request accepted");
      log("debug", instance.plugin.id, "request prepared", { model: card.execution.model });
      yield { type: "started", executionId, instance: instanceId, model: card.execution.model };

      const context: PluginExecutionContext = {
        executionId, signal,
        log: (severity, message, data) => log(severity, instance.plugin.id, message, data)
      };
      const pluginRequest = { model: card.execution.model, messages, options, providerOptions,...(structured?{structuredOutput:structuredClone(structured.spec)}:{}) };
      const run = instance.plugin.stream
        ? instance.plugin.stream(pluginRequest, context)
        : executeAsStream(instance.plugin.execute!.bind(instance.plugin), pluginRequest, context);

      let completion: Extract<PluginStreamEvent, { type: "completed" }> | undefined;
      for await (const observed of supervise(run, signal, timers)) {
        if (signal.aborted) break;
        if (observed.kind === "heartbeat") {
          yield { type: "heartbeat", executionId, elapsedMs: observed.elapsedMs, idleMs: observed.idleMs };
          continue;
        }
        const part = observed.value;
        if (completion) throw new Error("plugin emitted an event after completion");
        evidence.observe(part);
        switch (part.type) {
          case "text-delta": case "reasoning-delta": case "refusal-delta":
            yield {type:part.type,executionId,text:part.text}; break;
          case "tool-call-delta":
            yield {type:"tool-call-delta",executionId,delta:structuredClone(part.delta)};break;
          case "tool-call":
            yield {type:"tool-call",executionId,toolCall:structuredClone(part.toolCall)};break;
          case "progress":yield {type:"progress",executionId,message:part.message};break;
          case "completed":completion=structuredClone(part);break;
          default:throw new Error("plugin emitted unsupported event");
        }
      }
      if (signal.aborted || !completion) {
        completed = true;
        const result = signal.aborted
          ? fail("cancelled", "CANCELLED", "request cancelled")
          : fail("error", "STREAM_INCOMPLETE", "plugin stream ended without a completion event");
        yield { type: "failed", executionId, result };
        return;
      }
      log("info", "arcanai", "request completed");
      completed = true;
      yield {
        type: "completed", executionId,
        result: finish({ ...evidence.result("success"),
          ...(level !== "off" ? {diagnostics:structuredClone(diagnostics)} : {}) })
      };
    } catch (error) {
      completed = true;
      if (error instanceof ExecutionTimeoutError) {
        controller.abort(error);
        yield { type: "failed", executionId, result: fail("timeout", error.reason, error.message,error) };
      } else {
        const message = error instanceof Error ? error.message : "plugin execution failed";
        const providerCode = error instanceof Error && "code" in error && typeof error.code === "string" && /^[A-Z][A-Z0-9_]{0,63}$/.test(error.code) ? error.code : "PLUGIN_ERROR";
        const wasAborted=signal.aborted;
        controller.abort(error);
        const result = wasAborted
          ? fail("cancelled", "CANCELLED", "request cancelled",error)
          : fail("error", providerCode, message,error);
        yield { type: "failed", executionId, result };
      }
    } finally {
      if (!completed) controller.abort(new Error("stream consumer closed"));
      request.signal?.removeEventListener("abort", abort);
    }
  }
}

export function createArcanAI(maxDiagnostics: DiagnosticLevel = "trace"): ArcanAI {
  return new ArcanAI(maxDiagnostics);
}
