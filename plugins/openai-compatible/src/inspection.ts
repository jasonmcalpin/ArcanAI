import type { PluginExecutionRequest } from "arcanai";
import { bodyFor, OpenAICompatibleError, type OpenAICompatiblePluginConfig } from "./index.js";

async function json(config: OpenAICompatiblePluginConfig, relative: string, signal: AbortSignal, body?: unknown): Promise<any> {
  const response = await (config.fetch ?? fetch)(new URL(relative, config.baseUrl), {
    signal, redirect: "error",
    headers: { ...config.headers, ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    ...(body === undefined ? {} : { method: "POST", body: JSON.stringify(body) }),
  });
  if (!response.ok) throw new OpenAICompatibleError("RUNTIME_INSPECTION_FAILED", `Inspection ${relative}: HTTP ${response.status}`);
  return response.json();
}

/** Provider observations are claims from the endpoint, never independent attestation. */
export async function inspectOpenAICompatibleRuntime(config: OpenAICompatiblePluginConfig,
  model: string, signal: AbortSignal, inspection: "inventory" | "llama-cpp" = "inventory") {
  const inventory = await json(config, "models", signal);
  if (!Array.isArray(inventory.data) || !inventory.data.some((entry: any) => entry.id === model))
    throw new OpenAICompatibleError("MODEL_MISMATCH", "Requested model is absent from endpoint inventory");
  if (inspection === "inventory") return { model, source: "models", attributes: {} as Record<string, unknown> };
  const props = await json(config, "../props", signal);
  const context = props.default_generation_settings?.n_ctx;
  if (!Number.isSafeInteger(context) || context <= 0)
    throw new OpenAICompatibleError("INVALID_RUNTIME_METADATA", "llama.cpp props omitted per-slot context");
  const sampling = props.default_generation_settings?.params;
  const runtimeCommit = typeof props.build_info === "string" ? /^b[0-9]+-([a-f0-9]{7,40})$/i.exec(props.build_info)?.[1] : undefined;
  const attributes: Record<string, unknown> = { context,
    ...(runtimeCommit ? { runtimeCommit } : {}),
    ...(typeof props.model_ftype === "string" ? { quantization: props.model_ftype } : {}),
    ...(typeof sampling?.["speculative.types"] === "string" ? { specType: sampling["speculative.types"] } : {}),
    ...(typeof sampling?.temperature === "number" ? { temperature: sampling.temperature } : {}),
    ...(typeof sampling?.top_p === "number" ? { topP: sampling.top_p } : {}),
    ...(typeof sampling?.top_k === "number" ? { topK: sampling.top_k } : {}),
    ...(typeof sampling?.min_p === "number" ? { minP: sampling.min_p } : {}),
    ...(typeof props.model_alias === "string" ? { model: props.model_alias } : {}),
    ...(typeof props.build_info === "string" ? { runtimeBuild: props.build_info } : {}),
    ...(typeof props.model_ftype === "number" ? { modelFileType: props.model_ftype } : {}),
    ...(typeof props.total_slots === "number" ? { parallel: props.total_slots } : {}),
    ...(props.default_generation_settings?.params ? { sampling: props.default_generation_settings.params } : {}),
  };
  if (attributes.model && attributes.model !== model)
    throw new OpenAICompatibleError("MODEL_MISMATCH", "Inventory and active model alias disagree");
  return { model, source: "models,props", attributes };
}

/** Use the server's own chat preparation, sharing the generation wire serializer. */
export async function countLlamaCppInputTokens(config: OpenAICompatiblePluginConfig,
  request: PluginExecutionRequest, signal: AbortSignal): Promise<number> {
  const rendered = await json(config, "../apply-template", signal, bodyFor(request));
  if (typeof rendered.prompt !== "string")
    throw new OpenAICompatibleError("INVALID_RUNTIME_METADATA", "Chat template omitted text prompt");
  const result = await json(config, "../tokenize", signal, { content: rendered.prompt, add_special: false, parse_special: true });
  if (!Array.isArray(result.tokens) || !result.tokens.every((token: unknown) => Number.isInteger(token)))
    throw new OpenAICompatibleError("INVALID_RUNTIME_METADATA", "Tokenizer omitted token IDs");
  return result.tokens.length;
}
