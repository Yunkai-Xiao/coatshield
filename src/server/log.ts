// Structured server logging: one JSON line per event, with a closed set of scalar fields.
//
// There is no field for a body, a header, a person or free text, so none can be logged.
// Error messages are never logged: a parse error can quote a provider's response and a header
// error can quote a key, so `errorFields` keeps only the error's class name. Log what you know
// explicitly instead (for a provider HTTP failure: `provider` and the numeric `status`).
// Still, never put request data (names, phones, emails, signatures, images, cookies, headers) in
// an `Error` message in src/server/**: messages reach HTTP responses for HttpError.
//
// `setLogSink` is the seam an error-tracking vendor plugs into later.

export type LogLevel = "info" | "warn" | "error";

export interface LogFields {
  route?: string;
  method?: string;
  status?: number;
  code?: string;
  provider?: string;
  durationMs?: number;
  errName?: string;
}

export interface LogEntry extends LogFields {
  level: LogLevel;
  event: string;
  ts: string;
}

/** May be async (e.g. a vendor client); a rejected promise is caught and dropped, never awaited. */
export type LogSink = (entry: LogEntry) => void | Promise<void>;

const ALLOWED_KEYS: readonly (keyof LogFields)[] = [
  "route",
  "method",
  "status",
  "code",
  "provider",
  "durationMs",
  "errName",
];

const MAX_STRING = 300;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

const consoleSink: LogSink = (entry) => {
  console[entry.level](JSON.stringify(entry));
};

let sink: LogSink = consoleSink;

/** Replaces the log sink; `null` restores the console sink. */
export function setLogSink(next: LogSink | null): void {
  sink = next ?? consoleSink;
}

function clean(value: string): string {
  return value.replace(CONTROL_CHARS, " ").slice(0, MAX_STRING);
}

/** Logs one event. Copies only the allowed scalar fields; never throws or rejects. */
export function logEvent(level: LogLevel, event: string, fields: LogFields = {}): void {
  try {
    const entry: LogEntry = { level, event: clean(String(event)), ts: new Date().toISOString() };
    const out = entry as unknown as Record<string, string | number>;
    for (const key of ALLOWED_KEYS) {
      const value: unknown = (fields as Record<string, unknown>)[key];
      if (typeof value === "string") out[key] = clean(value);
      else if (typeof value === "number" && Number.isFinite(value)) out[key] = value;
    }
    const result = sink(entry);
    // Not awaited: logging never delays a request. A rejection must not become unhandled.
    if (result && typeof result.then === "function") result.then(undefined, () => {});
  } catch {
    // Logging must never break a request.
  }
}

// An error class name such as "TypeError" or "ProviderHttpError"; anything else is not trusted.
const ERROR_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

/** The error's class name only: no message, no stack, no other properties. */
export function errorFields(err: unknown): Pick<LogFields, "errName"> {
  if (!(err instanceof Error)) return { errName: "NonError" };
  return { errName: ERROR_NAME.test(err.name) ? err.name : "Error" };
}
