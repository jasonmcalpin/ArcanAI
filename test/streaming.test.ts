import test from "node:test";
import assert from "node:assert/strict";
import { createArcanAI, parseModelCard } from "../src/index.js";
import type { ModelPlugin, PluginStreamEvent } from "../src/index.js";

const card = parseModelCard({
  schemaVersion: "1.0", id: "stream-model",
  execution: { plugin: "test/stream", instance: "local", model: "model:1" }
});

test("stream and generate share the same text and terminal semantics", async () => {
  const plugin: ModelPlugin = {
    id: "test/stream",
    async *stream(): AsyncIterable<PluginStreamEvent> {
      yield { type: "text-delta", text: "hel" };
      yield { type: "text-delta", text: "lo" };
      yield { type: "completed", finishReason: "stop", usage: { outputTokens: 2 } };
    }
  };
  const runtime = createArcanAI();
  runtime.register({ id: "local", plugin });
  const events = [];
  for await (const event of runtime.stream({ card, messages: [] })) events.push(event);
  assert.deepEqual(events.map(x => x.type), ["started", "text-delta", "text-delta", "completed"]);
  assert.equal(events[1].type === "text-delta" && events[1].text, "hel");
  assert.equal(events[3].type === "completed" && events[3].result.text, "hello");
  const result = await runtime.generate({ card, messages: [] });
  assert.equal(result.status, "success");
  assert.equal(result.text, "hello");
  assert.deepEqual(result.usage, { outputTokens: 2 });
});

test("tool calls are preserved as structured outputs, not executed", async () => {
  const plugin: ModelPlugin = {
    id: "test/stream",
    async *stream() {
      yield { type: "tool-call" as const, toolCall: { id: "call1", name: "writeFile", arguments: { path: "/tmp/x" } } };
      yield { type: "completed" as const };
    }
  };
  const runtime = createArcanAI();
  runtime.register({ id: "local", plugin });
  const result = await runtime.generate({ card, messages: [] });
  assert.deepEqual(result.toolCalls, [{ id: "call1", name: "writeFile", arguments: { path: "/tmp/x" } }]);
  assert.equal(result.status, "success");
});

test("stream without completion returns a single terminal failure", async () => {
  const runtime = createArcanAI();
  runtime.register({ id: "local", plugin: { id: "test/stream", async *stream() { yield { type: "text-delta", text: "partial" } as const; } } });
  const events = [];
  for await (const event of runtime.stream({ card, messages: [] })) events.push(event);
  assert.deepEqual(events.map(x => x.type), ["started", "text-delta", "failed"]);
  const final = events[events.length - 1];
  assert.equal(final.type === "failed" && final.result.error?.code, "STREAM_INCOMPLETE");
});

test("events after provider completion are rejected without double-terminal output", async () => {
  const runtime = createArcanAI();
  runtime.register({ id: "local", plugin: {
    id: "test/stream",
    async *stream() {
      yield { type: "completed" } as const;
      yield { type: "text-delta", text: "late" } as const;
    }
  } });
  const events = [];
  for await (const event of runtime.stream({ card, messages: [] })) events.push(event);
  assert.deepEqual(events.map(x => x.type), ["started", "failed"]);
  const result = events[1];
  assert.equal(result.type === "failed" && result.result.error?.code, "PLUGIN_ERROR");
});

test("caller cancellation suppresses late completion", async () => {
  const abort = new AbortController();
  const runtime = createArcanAI();
  runtime.register({ id: "local", plugin: {
    id: "test/stream",
    async *stream() {
      yield { type: "text-delta", text: "partial" } as const;
      abort.abort();
      yield { type: "completed" } as const;
    }
  } });
  const events = [];
  for await (const event of runtime.stream({ card, messages: [], signal: abort.signal })) events.push(event);
  assert.deepEqual(events.map(x => x.type), ["started", "text-delta", "failed"]);
  assert.equal(events[2].type === "failed" && events[2].result.status, "cancelled");
});

test("abandoning a public stream aborts its plugin signal", async () => {
  let signal: AbortSignal | undefined;
  const runtime = createArcanAI();
  runtime.register({ id: "local", plugin: {
    id: "test/stream",
    async *stream(_request, context) {
      signal = context.signal;
      yield { type: "text-delta", text: "first" } as const;
      yield { type: "completed" } as const;
    }
  } });
  for await (const event of runtime.stream({ card, messages: [] })) {
    if (event.type === "text-delta") break;
  }
  assert.equal(signal?.aborted, true);
});

test("execute-only plugins are wrapped into the same stream protocol", async () => {
  const runtime = createArcanAI();
  runtime.register({ id: "local", plugin: { id: "test/stream", async execute() { return { text: "legacy" }; } } });
  const types: string[] = [];
  for await (const event of runtime.stream({ card, messages: [] })) types.push(event.type);
  assert.deepEqual(types, ["started", "text-delta", "completed"]);
});

test("host token ceilings reject request/card values before any provider call", async () => {
  let executed = false;
  const runtime = createArcanAI();
  runtime.register({ id: "local", limits: { maxTokens: 16 },
    plugin: { id: "test/stream", async *stream() {
      executed = true;
      yield { type: "completed" } as const;
    } } });
  const response = await runtime.generate({
    card: parseModelCard({ ...card, execution: { ...card.execution, options: { maxTokens: 32 } } }),
    messages: []
  });
  assert.equal(response.status, "error");
  assert.match(response.error?.message ?? "", /maxTokens exceeds/);
  assert.equal(executed, false);
});

test("required capabilities fail without a truthful adapter declaration", async () => {
  const runtime = createArcanAI();
  let invoked = false;
  runtime.register({ id: "local", capabilities: {
    schemaVersion: "1", modalities: ["text"], streaming: false, toolCalls: false,
  }, plugin: { id: "test/stream", async execute() { invoked = true; return { text: "hi" }; } } });
  const missing = await runtime.generate({ card, messages: [], requiredCapabilities: ["image"] });
  assert.equal(missing.status, "unavailable");
  assert.equal(missing.error?.code, "UNSUPPORTED_CAPABILITY");
  assert.equal(invoked, false);
  const okay = await runtime.generate({ card, messages: [], requiredCapabilities: ["text"] });
  assert.equal(okay.status, "success");
});

test("streamed text, reasoning and tool receipts are bounded independently", async () => {
  const cases: Array<{ kind: "text" | "reasoning" | "tools"; code: string }> = [
    { kind: "text", code: "OUTPUT_LIMIT" },
    { kind: "reasoning", code: "REASONING_LIMIT" },
    { kind: "tools", code: "TOOL_CALL_LIMIT" },
  ];
  for (const c of cases) {
    const runtime = createArcanAI();
    runtime.register({ id: "local", plugin: { id: "test/stream", async *stream() {
      if (c.kind === "text") yield { type: "text-delta", text: "too much" } as const;
      if (c.kind === "reasoning") yield { type: "reasoning-delta", text: "too much" } as const;
      if (c.kind === "tools") {
        yield { type: "tool-call", toolCall: { id: "1", name: "read", arguments: {} } } as const;
        yield { type: "tool-call", toolCall: { id: "2", name: "read", arguments: {} } } as const;
      }
      yield { type: "completed" } as const;
    } } });
    const response = await runtime.generate({ card, messages: [], limits: {
      maxOutputBytes: 4, maxReasoningBytes: 4, maxToolCalls: 1
    } });
    assert.equal(response.status, "error");
    assert.equal(response.error?.code, c.code);
  }
});

test('request and streamed native call snapshots cannot be mutated through observers', async () => {
  const runtime=createArcanAI('trace');
  const original={id:'first',name:'read',arguments:{path:'original'}};
  const messages=[{role:'assistant' as const,content:'',toolCalls:[original]}];
  runtime.register({id:'local',plugin:{id:'test/stream',async *stream(request){
    original.arguments.path='caller-mutated';
    assert.equal(request.messages[0]?.toolCalls?.[0]?.arguments.path,'original');
    const call={id:'result',name:'read',arguments:{path:'provider-original'}};
    yield {type:'tool-call' as const,toolCall:call};call.arguments.path='provider-mutated';
    yield {type:'completed' as const,finishReason:'tool_calls'};
  }}});
  let result;
  for await(const event of runtime.stream({card,messages,diagnostics:'trace',onDiagnostic:event=>{event.message='observer-mutated';}})) {
    if(event.type==='tool-call')event.toolCall.arguments.path='observer-mutated';
    if(event.type==='completed')result=event.result;
  }
  assert.equal(result?.toolCalls?.[0]?.arguments.path,'provider-original');
  assert.ok(result?.diagnostics?.every(event=>event.message!=='observer-mutated'));
});

test('tool argument capture is independently bounded and does not poison another request',async()=>{
  const runtime=createArcanAI();let oversized=true;
  runtime.register({id:'local',limits:{maxToolArgumentBytes:64},plugin:{id:'test/stream',async *stream(){
    if(oversized)yield {type:'tool-call' as const,toolCall:{id:'a',name:'read',arguments:{path:'x'.repeat(100)}}};
    else yield {type:'text-delta' as const,text:'READY'};
    yield {type:'completed' as const,finishReason:'stop'};
  }}});
  const failed=await runtime.generate({card,messages:[]});assert.equal(failed.error?.code,'TOOL_ARGUMENT_LIMIT');oversized=false;assert.equal((await runtime.generate({card,messages:[]})).text,'READY');
});

test('tool argument fragments obey host capture limits before final assembly',async()=>{
 const runtime=createArcanAI();runtime.register({id:'local',plugin:{id:'test/stream',async *stream(){
  yield {type:'tool-call-delta',delta:{index:0,argumentsDelta:'x'.repeat(100)}} as const;
  yield {type:'completed'} as const;
 }}});
 const r=await runtime.generate({card,messages:[],limits:{maxToolArgumentBytes:32}});
 assert.equal(r.error?.code,'TOOL_ARGUMENT_LIMIT');
});
test('reported reasoning and visible usage cannot exceed aggregate usage when combined',async()=>{
 const runtime=createArcanAI();runtime.register({id:'local',plugin:{id:'test/stream',async execute(){return {text:'ok',usage:{outputTokens:10,reasoningTokens:8,visibleOutputTokens:5}};}}});
 assert.equal((await runtime.generate({card,messages:[]})).error?.code,'INVALID_USAGE');
});
test('native output cannot reuse an originating identifier from supplied history',async()=>{
 const runtime=createArcanAI();runtime.register({id:'local',plugin:{id:'test/stream',async *stream(){yield {type:'tool-call',toolCall:{id:'used',name:'read',arguments:{}}} as const;yield {type:'completed'} as const;}}});
 const r=await runtime.generate({card,messages:[{role:'assistant',content:'',toolCalls:[{id:'used',name:'read',arguments:{}}]},{role:'tool',content:'done',toolCallId:'used',toolName:'read'}]});
 assert.equal(r.error?.code,'INVALID_TOOL_CALL');
});

test('malformed plugin values produce one terminal failure without poisoning retained evidence',async()=>{
 for(const event of [{type:'text-delta',text:42},{type:'completed',finishReason:()=>null},{type:'completed',usage:[]},{type:'completed',timings:42},{type:'progress',message:()=>null}]) {
  const runtime=createArcanAI();runtime.register({id:'local',plugin:{id:'test/stream',async *stream(){yield {type:'text-delta',text:'prefix'} as const;yield event as unknown as PluginStreamEvent;}}});
  const events=[];for await(const value of runtime.stream({card,messages:[]}))events.push(value);
  assert.equal(events.filter(x=>x.type==='failed'||x.type==='completed').length,1);
  const final=events.at(-1);assert.equal(final?.type,'failed');assert.equal(final?.type==='failed'&&final.result.text,'prefix');
  const expected='usage' in event?'INVALID_USAGE':'timings' in event?'INVALID_TIMINGS':'INVALID_RESPONSE';
  assert.equal(final?.type==='failed'&&final.result.error?.code,expected);
 }
});
