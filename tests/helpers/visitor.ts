import { runAsVisitor, type FakeVisitor } from "./fake-next-headers";

export type { FakeVisitor };

export function newVisitor(): FakeVisitor {
  return { jar: new Map(), setCalls: [] };
}

/**
 * Runs `fn` as this visitor (`null` = a fresh visitor with no cookies), in its own request
 * scope: overlapping calls (e.g. under Promise.all) keep separate cookie jars.
 */
export function call<T>(visitor: FakeVisitor | null, fn: () => Promise<T>): Promise<T> {
  return runAsVisitor(visitor ?? newVisitor(), fn);
}

const BASE = "http://test.local";

export function jsonRequest(
  method: string,
  path: string,
  body?: unknown,
  headers?: Record<string, string>
): Request {
  return new Request(BASE + path, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** A request whose body is a stream with no Content-Length (like a chunked upload). */
export function streamRequest(method: string, path: string, text: string): Request {
  const bytes = new TextEncoder().encode(text);
  const CHUNK = 64 * 1024;
  let offset = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.byteLength) {
        controller.close();
        return;
      }
      controller.enqueue(bytes.slice(offset, offset + CHUNK));
      offset += CHUNK;
    },
  });
  return new Request(BASE + path, {
    method,
    headers: { "content-type": "application/json" },
    body,
    duplex: "half",
  } as RequestInit & { duplex: "half" });
}
