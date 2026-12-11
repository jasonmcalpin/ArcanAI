import test from "node:test";
import assert from "node:assert/strict";
import { inspectOpenAICompatibleRuntime, countLlamaCppInputTokens } from "../dist/index.js";

test("inventory is an observation; llama.cpp inspection uses explicit runtime metadata and shared wire history", async () => {
  const bodies = [];
  const config = { baseUrl: "http://127.0.0.1:8084/v1/", fetch: async (url, init) => {
    assert.equal(init.redirect, "error");
    bodies.push([url.pathname, init.body && JSON.parse(init.body)]);
    return Response.json(url.pathname === "/v1/models" ? { data: [{ id: "model" }] }
      : url.pathname === "/props" ? { model_alias: "model", default_generation_settings: { n_ctx: 8192 } }
      : url.pathname === "/apply-template" ? { prompt: "prepared prompt" } : { tokens: [1, 2, 3] });
  } };
  assert.deepEqual((await inspectOpenAICompatibleRuntime(config, "model", new AbortController().signal)).attributes, {});
  assert.equal((await inspectOpenAICompatibleRuntime(config, "model", new AbortController().signal, "llama-cpp")).attributes.context, 8192);
  await assert.rejects(inspectOpenAICompatibleRuntime(config, "other", new AbortController().signal), /absent/);
  const request = { model: "model", options: { maxTokens: 64 }, providerOptions: {}, messages: [
    { role: "assistant", content: "", toolCalls: [{ id: "a", name: "inspect", arguments: { id: "17" } }] },
    { role: "tool", content: "healthy", toolCallId: "a", toolName: "inspect" }
  ] };
  assert.equal(await countLlamaCppInputTokens(config, request, new AbortController().signal), 3);
  const wire = bodies.find(([path]) => path === "/apply-template")[1];
  assert.equal(wire.messages[0].tool_calls[0].id, "a");
  assert.equal(wire.messages[1].tool_call_id, "a");
});
