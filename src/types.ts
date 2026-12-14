/** Public execution contract. No provider-specific logic belongs here. */
export type DiagnosticLevel = "off" | "basic" | "verbose" | "trace";
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
export type JsonRecord = Record<string, JsonValue>;

export interface StructuredOutputRequest {
  mode: "prompted-json" | "native-json" | "native-schema";
  /** Portable JSON Schema subset; never interpreted as code or fetched over a network. */
  schema?: JsonRecord;
  name?: string;
}
export interface StructuredOutputResult {
  /** SDK-local JSON parsing and validation, separate from provider generation. */
  validationMs?: number;
  schema?: JsonRecord;
  name?: string;
  revision: string;
  mode: StructuredOutputRequest["mode"];
  /** Provider-requested is not independently verified decoding enforcement. */
  enforcement: "prompted" | "provider-requested";
  status: "valid" | "invalid-json" | "schema-mismatch" | "incomplete" | "refused" | "tool-call" | "completion-unverified" | "not-evaluated";
  value?: JsonValue;
  errors?: Array<{path:string;keyword:string;message:string}>;
}
export type OutputStatus = "complete" | "incomplete" | "refused";

/** Structured content is shared by every host; plugin decides how to render it. */
export type ContentPart =
  | { type: "text"; text: string }
  | { type: "image"; source: { type: "url"; url: string } };

export interface Message {
  role: "system" | "developer" | "user" | "assistant" | "tool";
  content: string | ContentPart[];
  toolCallId?: string;
  /** Structured assistant tool calls from an earlier turn; provider renders natively. */
  toolCalls?: ToolCall[];
  /** Name of the tool producing a tool-role receipt. */
  toolName?: string;
}

export interface GenerationOptions {
  temperature?: number;
  topP?: number;
  maxTokens?: number;
}

export interface ExecutionCard {
  schemaVersion: "1.0" | "1.1";
  id: string;
  execution: {
    plugin: string;
    instance?: string;
    model: string;
    options?: GenerationOptions;
    providerOptions?: JsonRecord;
    /** Declarative plugin-owned model loader settings, never executable code. */
    runtime?: JsonRecord;
    /** Shared declarative prompt, tool, reasoning and generation profile. */
    profile?: JsonRecord;
    /** Model-scoped claims, separate from plugin support and runtime observations. */
    capabilities?: CapabilityEvidence;
    structuredOutput?: StructuredOutputRequest;
  };
}

export interface DiagnosticEvent {
  executionId: string;
  timestamp: string;
  level: "debug" | "info" | "warn" | "error";
  source: string;
  message: string;
  data?: JsonRecord;
}

export interface PluginExecutionRequest {
  model: string;
  messages: Message[];
  options: GenerationOptions;
  providerOptions: JsonRecord;
  structuredOutput?: StructuredOutputRequest;
}

export interface PluginExecutionContext {
  executionId: string;
  signal: AbortSignal;
  log(level: DiagnosticEvent["level"], message: string, data?: JsonRecord): void;
}

/** Counts are reported by the provider. Absent splits are unavailable, never inferred. */
export interface GenerationUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  cachedInputTokens?: number;
  reasoningTokens?: number;
  visibleOutputTokens?: number;
}
export interface ProviderTimings {
  inputProcessingMs?: number;
  outputGenerationMs?: number;
  outputTokensPerSecond?: number;
}
/** All event offsets are relative to this SDK request, not the first visible answer. */
export interface ExecutionTimings {
  requestPreparationMs: number;
  firstReasoningMs?: number;
  firstVisibleMs?: number;
  firstToolCallMs?: number;
  completionMs?: number;
  totalMs: number;
  provider?: ProviderTimings;
}
/** Stream fragments are observations, not executable/authorized ToolCalls. */
export interface ToolCallDelta {
  index: number;
  id?: string;
  name?: string;
  argumentsDelta?: string;
}
export interface PluginFailureEvidence {
  outputStatus?: OutputStatus;
  finishReason?: string;
  usage?: GenerationUsage;
  timings?: ProviderTimings;
  providerMetadata?: JsonRecord;
}

export interface PluginExecutionResult {
  text: string;
  refusal?: string;
  outputStatus?: OutputStatus;
  reasoning?: string;
  finishReason?: string;
  usage?: GenerationUsage;
  timings?: ProviderTimings;
  providerMetadata?: JsonRecord;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: JsonRecord;
}

/** A streaming provider must emit exactly one completed event as its final event. */
export type PluginStreamEvent =
  | { type: "text-delta"; text: string }
  | { type: "reasoning-delta"; text: string }
  | { type: "refusal-delta"; text: string }
  | { type: "tool-call-delta"; delta: ToolCallDelta }
  | { type: "tool-call"; toolCall: ToolCall }
  | { type: "progress"; message?: string }
  | { type: "completed"; outputStatus?: OutputStatus; finishReason?: string; usage?: PluginExecutionResult["usage"]; timings?: ProviderTimings; providerMetadata?: JsonRecord };

/** Legacy execute-only plugins are adapted to the same public stream contract. */
export interface ModelPlugin {
  readonly id: string;
  readonly descriptor?: PluginDescriptor;
  execute?(request: PluginExecutionRequest, context: PluginExecutionContext): Promise<PluginExecutionResult>;
  stream?(request: PluginExecutionRequest, context: PluginExecutionContext): AsyncIterable<PluginStreamEvent>;
  start?(): Promise<void>;
  stop?(): Promise<void>;
}

/** Adapter claims only; model-card declarations and BML observations are distinct. */
export interface PluginCapabilities {
  schemaVersion: "1";
  modalities: Array<"text" | "image">;
  streaming: boolean;
  toolCalls: boolean;
}

/** Independent host ceilings cannot be widened by cards or request overrides. */
export interface ExecutionLimits {
  maxTokens?: number;
  maxOutputBytes?: number;
  maxReasoningBytes?: number;
  maxToolArgumentBytes?: number;
  maxToolCalls?: number;
  maxDiagnosticEvents?: number;
}

export interface PluginInstance {
  id: string;
  plugin: ModelPlugin;
  /** Optional adapter capability declaration; unknown is not proof of support. */
  capabilities?: PluginCapabilities;
  /** Host-supplied, model-bound observations. Registration performs no discovery I/O. */
  capabilityEvidence?: CapabilityEvidence[];
  defaults?: {
    options?: GenerationOptions;
    providerOptions?: JsonRecord;
  };
  limits?: ExecutionLimits;
}

export interface GenerateRequest {
  card: ExecutionCard;
  instance?: string;
  messages: Message[];
  options?: GenerationOptions;
  providerOptions?: JsonRecord;
  diagnostics?: DiagnosticLevel;
  /** Stream reasoning normally, but optionally omit its text from retained results. */
  captureReasoning?: boolean;
  signal?: AbortSignal;
  /** Wall-clock liveness controls; omitted deadlines are disabled. */
  timers?: { heartbeatMs?: number; idleMs?: number; totalMs?: number };
  onDiagnostic?: (event: DiagnosticEvent) => void;
  /** Optional explicit requirements; unsupported or undeclared capabilities fail before provider invocation. */
  requiredCapabilities?: CapabilityName[];
  structuredOutput?: StructuredOutputRequest;
  /** Exact prepared-token count supplied by the host/provider helper, never estimated by core. */
  context?: { preparedInputTokens: number; reservedOutputTokens: number };
  /** Optional request-local tightening of instance limits, never widening. */
  limits?: ExecutionLimits;
}

export type ExecutionStatus = "success" | "error" | "timeout" | "cancelled" | "unavailable";

export interface GenerateResult {
  status: ExecutionStatus;
  executionId: string;
  text?: string;
  refusal?: string;
  outputStatus?: OutputStatus;
  structuredOutput?: StructuredOutputResult;
  reasoning?: string;
  finishReason?: string;
  usage?: PluginExecutionResult["usage"];
  timings?: ExecutionTimings;
  providerMetadata?: JsonRecord;
  toolCalls?: ToolCall[];
  error?: { code: string; message: string; category?: ErrorCategory; retryable?: boolean; httpStatus?: number };
  diagnostics?: DiagnosticEvent[];
}

/** Public stream events. A terminal event contains the authoritative final result. */
export type ExecutionEvent =
  | { type: "started"; executionId: string; instance: string; model: string }
  | { type: "text-delta"; executionId: string; text: string }
  | { type: "reasoning-delta"; executionId: string; text: string }
  | { type: "refusal-delta"; executionId: string; text: string }
  | { type: "tool-call-delta"; executionId: string; delta: ToolCallDelta }
  | { type: "tool-call"; executionId: string; toolCall: ToolCall }
  | { type: "progress"; executionId: string; message?: string }
  | { type: "heartbeat"; executionId: string; elapsedMs: number; idleMs: number }
  | { type: "completed"; executionId: string; result: GenerateResult }
  | { type: "failed"; executionId: string; result: GenerateResult };

/** Execution integration features, not model-quality qualifications. Missing means unknown. */
export type CapabilityName = "text" | "image" | "textOutput" | "imageOutput" |
  "streaming" | "reasoning" | "toolCalls" | "toolCallBatches" | "toolContinuation" |
  "structuredOutput" | "jsonMode" | "jsonSchema" | "embeddings" | "tokenCounting" |
  "runtimeInspection" | "cancellation" | "reasoningControl" | "usage" | "timing" |
  "readiness" | "loading" | "unloading";
export type CapabilitySupport = "supported" | "unsupported" | "unknown";
export interface CapabilityLimits {
  advertisedContext?: number;
  allocatedContext?: number;
  maxOutputTokens?: number;
  concurrency?: number;
}
export interface PluginDescriptor {
  schemaVersion: "1";
  features: Partial<Record<CapabilityName, CapabilitySupport>>;
  samplingControls?: Array<keyof GenerationOptions>;
}
export interface CapabilityEvidence {
  schemaVersion: "1";
  scope: "model" | "runtime";
  source: "model-declared" | "provider-advertised" | "runtime-observed" | "conformance-verified";
  model: string;
  features?: Partial<Record<CapabilityName, CapabilitySupport>>;
  limits?: CapabilityLimits;
  samplingControls?: Array<keyof GenerationOptions>;
  reference?: string;
}
export interface CapabilityDiscovery {
  schemaVersion: "1";
  instance: string;
  plugin: string;
  model: string;
  features: Record<CapabilityName, {
    integration: CapabilitySupport;
    effective: CapabilitySupport;
  }>;
  evidence: Array<{ source: "plugin-declared" | "host-declared"; descriptor: PluginDescriptor } | CapabilityEvidence>;
  limits: CapabilityLimits;
}
export type ErrorCategory = "invalid-request" | "unsupported" | "authentication" |
  "authorization" | "rate-limit" | "resource" | "unavailable" | "transport" |
  "malformed-response" | "context-limit" | "cancelled" | "timeout" | "provider";
