import { ProviderError } from "../errors.js";

/** Bounded line framing shared by HTTP provider adapters; owns reader cleanup. */
export async function* sseLines(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let remaining = "";
  try {
    while (true) {
      const chunk = await reader.read();
      remaining += decoder.decode(chunk.value ?? new Uint8Array(), { stream: !chunk.done });
      if (remaining.length > 1024 * 1024 && !remaining.includes("\n")) {
        throw new ProviderError("INVALID_RESPONSE", "SSE line exceeds 1 MiB");
      }
      let at = remaining.indexOf("\n");
      while (at >= 0) {
        const line = remaining.slice(0, at).trimEnd();
        remaining = remaining.slice(at + 1);
        if (line.length > 1024 * 1024) {
          throw new ProviderError("INVALID_RESPONSE", "SSE line exceeds 1 MiB");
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
