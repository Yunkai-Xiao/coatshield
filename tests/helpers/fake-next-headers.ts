// Stand-in for `next/headers` under Vitest (see vitest.config.mts). Route handlers call
// `cookies()` and `headers()`, which need a Next request scope; tests drive this module instead.
//
// Each `runAsVisitor()` (used by `call()` in ./visitor.ts) gets its own scope through
// AsyncLocalStorage, like a real request: overlapping calls never see each other's cookie jar.
// Outside such a scope, the module-level default (set by `setVisitor`) is used.
import { AsyncLocalStorage } from "node:async_hooks";

export interface CookieSetCall {
  name: string;
  value: string;
  options: Record<string, unknown> | undefined;
}

/** One browser's cookie jar plus the cookies the handlers set on it. */
export interface FakeVisitor {
  jar: Map<string, string>;
  setCalls: CookieSetCall[];
}

interface FakeState extends FakeVisitor {
  requestHeaders: Headers;
}

const scope = new AsyncLocalStorage<FakeState>();
let fallback: FakeState = { jar: new Map(), setCalls: [], requestHeaders: new Headers() };

const current = (): FakeState => scope.getStore() ?? fallback;

export async function cookies() {
  const state = current();
  return {
    get(name: string): { name: string; value: string } | undefined {
      const value = state.jar.get(name);
      return value === undefined ? undefined : { name, value };
    },
    set(name: string, value: string, options?: Record<string, unknown>) {
      state.jar.set(name, value);
      state.setCalls.push({ name, value, options });
    },
  };
}

export async function headers(): Promise<Headers> {
  return current().requestHeaders;
}

/**
 * Runs `fn` as this visitor, in its own scope. The request headers are the ones set by
 * `setRequestHeaders` before the call. The visitor's jar is shared by reference, so later calls
 * see the cookie.
 */
export function runAsVisitor<T>(visitor: FakeVisitor, fn: () => Promise<T>): Promise<T> {
  const state: FakeState = {
    jar: visitor.jar,
    setCalls: visitor.setCalls,
    requestHeaders: new Headers(fallback.requestHeaders),
  };
  return scope.run(state, fn);
}

/** Points the default (outside any `runAsVisitor` scope) at this visitor's jar. */
export function setVisitor(visitor: FakeVisitor): void {
  fallback = { ...fallback, jar: visitor.jar, setCalls: visitor.setCalls };
}

export function setRequestHeaders(init: HeadersInit): void {
  fallback = { ...fallback, requestHeaders: new Headers(init) };
}

export function resetFakeHeaders(): void {
  fallback = { jar: new Map(), setCalls: [], requestHeaders: new Headers() };
}
