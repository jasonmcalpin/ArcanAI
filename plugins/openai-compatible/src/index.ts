import {rejectStructuredOutputConflict} from "../../../dist/src/structured-output/index.js";
import descriptorData from "./descriptor.json" with { type: "json" };
import { validateToolHistory } from "../../../dist/src/tool-history.js";
import { validatePluginDescriptor } from "../../../dist/src/capabilities.js";
import type {
  GenerationUsage, ProviderTimings, PluginFailureEvidence, JsonRecord, Message, ModelPlugin, PluginExecutionRequest, PluginStreamEvent, ToolCall,
} from "arcanai";

import { usageFrom, timingsFrom, validId } from "./stream-evidence.js";

export interface OpenAICompatiblePluginConfig {
  /** Explicit operator-selected root ending in /v1/ or a local equivalent. */
  baseUrl: string;
  /** Credentials are injected by the host; never stored in model cards. */
  apiKey?: string;
  /** Opt in to bounded sanitized provider payloads on failure. Default false. */
  captureFailurePayloads?: boolean;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
}
export class OpenAICompatibleError extends Error {
  constructor(readonly code: string, message: string, readonly partial?: PluginFailureEvidence) {
    super(message);
    this.name = "OpenAICompatibleError";
  }
}
const record = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v);
function validUrl(value: string): URL {
  const url = new URL(value);
  if (!["http:", "https:"].includes(url.protocol) ||
      url.username || url.password || url.search || url.hash) {
    throw new OpenAICompatibleError("INVALID_ENDPOINT",
      "Provider base URL must be an explicit HTTP(S) endpoint without embedded credentials");
  }
  return url;
}
function content(message: Message): string {
  if (typeof message.content === "string") return message.content;
  if (message.content.some(part => part.type !== "text")) {
    throw new OpenAICompatibleError("UNSUPPORTED_CONTENT",
      "This adapter supports text input only");
  }
  return message.content.map(part => part.type === "text" ? part.text : "").join("");
}
function messagesToWire(messages: Message[]): unknown[] {
  validateToolHistory(messages);
  const wire=messages.map(message => {
    if (message.role === "tool") {
      if (typeof message.toolCallId !== "string" || !message.toolCallId ||
          message.toolName === undefined) {
        throw new OpenAICompatibleError("INVALID_TOOL_HISTORY",
          "Tool receipts require the original call ID and name");
      }
      return { role: "tool", tool_call_id: message.toolCallId, content: content(message) };
    }
    if (message.toolCallId || message.toolName) {
      throw new OpenAICompatibleError("INVALID_TOOL_HISTORY",
        "Only tool-role messages may carry tool-result IDs");
    }
    if (message.toolCalls?.length && message.role !== "assistant") {
      throw new OpenAICompatibleError("INVALID_TOOL_HISTORY", "Only assistants issue tool calls");
    }
    return {
      role: message.role, content: content(message),
      ...(message.toolCalls?.length ? { tool_calls: message.toolCalls.map(call => ({
        id: call.id, type: "function", function: {
          name: call.name, arguments: JSON.stringify(call.arguments)
        }
      })) } : {}),
    };
  });
  return wire;
}
export function bodyFor(request: PluginExecutionRequest): Record<string, unknown> {
  const structured=rejectStructuredOutputConflict(request,["response_format"]);
  const allowed = new Set(["tools", "tool_choice", "response_format", "seed", "stop", "frequency_penalty", "presence_penalty"]);
  const options: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(request.providerOptions)) {
    if (!allowed.has(key)) throw new OpenAICompatibleError("UNSUPPORTED_OPTION",
      "Unsupported OpenAI-compatible option: " + key);
    options[key] = value;
  }
  if (options.tools !== undefined && !Array.isArray(options.tools)) {
    throw new OpenAICompatibleError("INVALID_OPTIONS", "tools must be an array");
  }
  return {
    model: request.model, messages: messagesToWire(request.messages), stream: true,
    stream_options: { include_usage: true },
    ...(request.options.temperature === undefined ? {} : { temperature: request.options.temperature }),
    ...(request.options.topP === undefined ? {} : { top_p: request.options.topP }),
    ...(request.options.maxTokens === undefined ? {} : { max_tokens: request.options.maxTokens }),
    ...options,
    ...(structured?.mode==='native-json'?{response_format:{type:'json_object'}}:structured?.mode==='native-schema'?{response_format:{type:'json_schema',json_schema:{name:structured.name??'result',strict:true,schema:structured.schema}}}:{}),
  };
}
async function* sseLines(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let remaining = "";
  try {
    while (true) {
      const chunk = await reader.read();
      remaining += decoder.decode(chunk.value ?? new Uint8Array(), { stream: !chunk.done });
      if (remaining.length > 1024 * 1024 && !remaining.includes("\n")) {
        throw new OpenAICompatibleError("INVALID_RESPONSE", "SSE line exceeds 1 MiB");
      }
      let at = remaining.indexOf("\n");
      while (at >= 0) {
        const line = remaining.slice(0, at).trimEnd();
        remaining = remaining.slice(at + 1);
        if (line.length > 1024 * 1024) {
          throw new OpenAICompatibleError("INVALID_RESPONSE", "SSE line exceeds 1 MiB");
        }
        yield line;
        at = remaining.indexOf("\n");
      }
      if (chunk.done) {
        if (remaining.trim()) yield remaining.trim();
        break;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
type ToolDelta = { id?: string; name?: string; arguments: string };
function parsePacket(data: string): Record<string, unknown> {
  let value: unknown;
  try { value = JSON.parse(data); } catch {
    throw new OpenAICompatibleError("INVALID_RESPONSE", "Provider returned invalid SSE JSON");
  }
  if (!record(value)) throw new OpenAICompatibleError("INVALID_RESPONSE", "SSE payload must be an object");
  if (record(value.error)) throw new OpenAICompatibleError("PROVIDER_ERROR",
    String(value.error.message ?? "Provider rejected request").slice(0, 300));
  return value;
}
/**
 * Implements /v1/chat/completions on explicitly configured compatible servers.
 * Compatibility is per endpoint and feature, never assumed from a hostname.
 * Does not execute tool calls or install services/models.
 */
export function openAICompatiblePlugin(config: OpenAICompatiblePluginConfig): ModelPlugin {
  const base = validUrl(config.baseUrl);
  const endpoint = new URL("chat/completions", base.href.endsWith("/") ? base.href : base.href + "/");
  const client = config.fetch ?? fetch;
  return {
    id: "@arcanai/plugin-openai-compatible",
    descriptor: validatePluginDescriptor(descriptorData),
    async *stream(request, context): AsyncIterable<PluginStreamEvent> {
      const body = bodyFor(request);
      if (context.signal.aborted) throw new OpenAICompatibleError("CANCELLED", "Execution cancelled");
      let done = false, finish: string | undefined,refused=false;
      const tools = new Map<number, ToolDelta>();
      let usage: GenerationUsage = {};
      let timings: ProviderTimings | undefined;
      let lastPayload: string | undefined;
      let packetCount=0;
      const secrets=[config.apiKey,...Object.entries(config.headers??{}).filter(([k])=>/authorization|api.?key|token|secret/i.test(k)).map(([,v])=>v)].filter((x):x is string=>Boolean(x));
      const safe=(value:string)=>secrets.reduce((text,secret)=>text.split(secret).join("[REDACTED]"),value);
      try {
      const response = await client(endpoint, {
        method: "POST", signal: context.signal,
        headers: {
          "Content-Type": "application/json",
          ...(config.apiKey ? { Authorization: "Bearer " + config.apiKey } : {}),
          ...config.headers,
        },
        body: JSON.stringify(body)
      });
      context.log("debug", "provider responded", { httpStatus: response.status });
      if (!response.ok) throw new OpenAICompatibleError("HTTP_" + response.status,
        "OpenAI-compatible provider returned HTTP " + response.status);
      if (!response.body) throw new OpenAICompatibleError("INVALID_RESPONSE", "Missing streaming response body");
      for await (const line of sseLines(response.body)) {
        if (context.signal.aborted) return;
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") { done = true; break; }
        lastPayload=data;packetCount++;
        const packet = parsePacket(data);
        const reportedUsage=usageFrom(packet.usage);if(reportedUsage)usage={...usage,...reportedUsage};
        const reportedTimings=timingsFrom(packet.timings);if(reportedTimings)timings={...timings,...reportedTimings};
        if (typeof packet.model === "string" && packet.model !== request.model)
          throw new OpenAICompatibleError("MODEL_MISMATCH", "Response model differs from requested deployment");
        if (!Array.isArray(packet.choices)) {
          // Usage-only final chunk is permitted.
          if (record(packet.usage)) continue;
          throw new OpenAICompatibleError("INVALID_RESPONSE", "Missing choices array");
        }
        if (packet.choices.length > 1) {
          throw new OpenAICompatibleError("UNSUPPORTED_CAPABILITY", "Multiple concurrent choices are unsupported");
        }
        const choice = packet.choices[0];
        if (record(choice)) {
          if (typeof choice.finish_reason === "string") finish = choice.finish_reason;
          if (record(choice.delta)) {
            const delta = choice.delta;
            if(typeof delta.refusal==="string"&&delta.refusal){refused=true;yield {type:"refusal-delta",text:delta.refusal};}
            if (typeof delta.reasoning_content === "string" && delta.reasoning_content)
              yield { type:"reasoning-delta",text:delta.reasoning_content };
            if (typeof delta.content === "string" && delta.content)
              yield { type: "text-delta", text: delta.content };
            if (Array.isArray(delta.tool_calls)) {
              for (const entry of delta.tool_calls) {
                if (!record(entry) || !Number.isSafeInteger(entry.index) ||
                    (entry.index as number) < 0 || (entry.index as number) > 128) {
                  throw new OpenAICompatibleError("INVALID_RESPONSE", "Invalid tool-call delta index");
                }
                const key = entry.index as number;
                const part = tools.get(key) ?? { arguments: "" };
                if (entry.id!==undefined&&entry.id!==null) {
                  if(!validId(entry.id)||(part.id!==undefined&&part.id!==entry.id))throw new OpenAICompatibleError("INVALID_RESPONSE","Malformed or changing native call identifier");
                  part.id=entry.id;
                }
                if (record(entry.function)) {
                  if (typeof entry.function.name === "string") {
                    part.name=(part.name??"")+entry.function.name;
                    if(part.name.length>256)throw new OpenAICompatibleError("INVALID_RESPONSE","Tool name exceeds bound");
                  }
                  if (typeof entry.function.arguments === "string") {
                    part.arguments += entry.function.arguments;
                    if (part.arguments.length > 65536)
                      throw new OpenAICompatibleError("INVALID_RESPONSE", "Tool argument stream exceeds bound");
                  }
                }
                tools.set(key, part);
                yield {type:"tool-call-delta",delta:{index:key,
                  ...(typeof entry.id==="string"?{id:entry.id}:{}),
                  ...(record(entry.function)&&typeof entry.function.name==="string"?{name:entry.function.name}:{}),
                  ...(record(entry.function)&&typeof entry.function.arguments==="string"?{argumentsDelta:entry.function.arguments}:{})}};
              }
            }
          }
        }

      }
      if (!done) throw new OpenAICompatibleError("STREAM_INCOMPLETE",
        "Provider disconnected without terminal [DONE] event");
      if(!finish)throw new OpenAICompatibleError("INVALID_RESPONSE","Provider omitted the choice termination reason");
      const ids=new Set(request.messages.flatMap(message => (message.toolCalls ?? []).map(call => call.id)));
      for (const [index, entry] of [...tools].sort(([a], [b]) => a - b)) {
        if (!validId(entry.id) || ids.has(entry.id) || !entry.name?.trim())
          throw new OpenAICompatibleError("INVALID_RESPONSE", "Incomplete tool call #" + index);
        ids.add(entry.id);
        let args: unknown;
        try { args = JSON.parse(entry.arguments); } catch {
          throw new OpenAICompatibleError("INVALID_RESPONSE", "Malformed tool-call arguments");
        }
        if (!record(args)) throw new OpenAICompatibleError("INVALID_RESPONSE",
          "Tool-call arguments must be an object");
        const call: ToolCall = { id: entry.id, name: entry.name, arguments: args as JsonRecord };
        yield { type: "tool-call", toolCall: call };
      }
      yield { type: "completed", finishReason: finish, usage, ...(timings?{timings}:{}),...(refused||finish==="content_filter"?{outputStatus:"refused" as const}:finish==="length"?{outputStatus:"incomplete" as const}:["stop","tool_calls","function_call"].includes(finish)?{outputStatus:"complete" as const}:{}) };
      } catch(error) {
        let remaining=16384;
        const fragments=[...tools].sort(([a],[b])=>a-b).map(([index,part])=>{
          const args=safe(part.arguments);const captured=args.slice(0,Math.min(4096,remaining));remaining-=captured.length;
          return {index,...(part.id?{id:safe(part.id).slice(0,256)}:{}),...(part.name?{name:safe(part.name).slice(0,256)}:{}),argumentsText:captured,truncated:captured.length<args.length};
        });
        const code=error instanceof Error&&"code" in error&&typeof error.code==="string"?error.code:"PROVIDER_TRANSPORT_ERROR";
        throw new OpenAICompatibleError(code,safe(error instanceof Error?error.message:"Provider stream failed").slice(0,1024),{
          ...(finish?{finishReason:finish}:{}),usage,...(timings?{timings}:{}),
          providerMetadata:{streamComplete:done,packetCount,...(config.captureFailurePayloads ? {...(lastPayload?{lastPayload:safe(lastPayload).slice(0,4096),lastPayloadTruncated:lastPayload.length>4096}:{}),toolCallFragments:fragments} : {})}});
      }
    }
  };
}

export { inspectOpenAICompatibleRuntime, countLlamaCppInputTokens } from "./inspection.js";
