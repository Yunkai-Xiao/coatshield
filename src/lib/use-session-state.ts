"use client";

import { useCallback, useSyncExternalStore } from "react";

// Form state that survives a full page load in the same tab (for example switching the
// marketing page from / to /ja, which crosses root layouts). Backed by sessionStorage, with an
// in-memory copy so it still works when storage is blocked. useSyncExternalStore renders the
// default during hydration, so server and client HTML always match.

const memory = new Map<string, string>();
const listeners = new Set<() => void>();
const PREFIX = "coatshield:";

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function read(key: string): string | null {
  if (memory.has(key)) return memory.get(key) ?? null;
  try {
    return window.sessionStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}

function write(key: string, raw: string) {
  memory.set(key, raw);
  try {
    window.sessionStorage.setItem(PREFIX + key, raw);
  } catch {
    // Storage blocked: the in-memory copy still serves this page.
  }
  listeners.forEach((cb) => cb());
}

/** "Kumo" → string, 48 → number, true → boolean (so the setter accepts any value of the type). */
type Widen<T> = T extends string ? string : T extends number ? number : boolean;

/** Like useState, persisted per tab. Stored values of a different type than `initial` are ignored. */
export function useSessionState<T extends string | number | boolean>(
  key: string,
  initialValue: T
): [Widen<T>, (next: Widen<T>) => void] {
  const initial = initialValue as unknown as Widen<T>;
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null
  );

  let value = initial;
  if (raw !== null) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === typeof initial) value = parsed as Widen<T>;
    } catch {
      // Corrupt entry: fall back to the default.
    }
  }

  const set = useCallback((next: Widen<T>) => write(key, JSON.stringify(next)), [key]);
  return [value, set];
}
