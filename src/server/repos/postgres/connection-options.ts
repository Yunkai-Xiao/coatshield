// Which TLS setting a database URL gets. Pure (no driver, no server-only): used by the app's
// client (./client.ts) and by the database scripts (scripts/db/lib/connect.ts).
//
// Default: no TLS for a database on this machine or in a local container network, `require`
// (encrypted, certificate not checked) for anything else. A URL that asks for certificate
// verification (`sslmode=verify-ca` / `verify-full`, or an `sslrootcert`) keeps it: the option is
// then left out, so the driver uses the URL's own setting. A remote URL never gets less than
// `require`, even if it says `sslmode=disable` or `prefer`.

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "postgres", "db"]);
const VERIFYING_MODES = new Set(["verify-ca", "verify-full"]);

/** True for a database on this machine or in a local container network. */
export function isLocalHost(url: string): boolean {
  try {
    return LOCAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}

/** The `ssl` option to pass to postgres(), or undefined to leave TLS to the URL. */
export function sslOption(url: string): false | "require" | undefined {
  let params: URLSearchParams;
  try {
    params = new URL(url).searchParams;
  } catch {
    return "require";
  }
  const mode = params.get("sslmode");
  if (params.has("sslrootcert")) return undefined; // verification against a given root
  if (mode !== null && VERIFYING_MODES.has(mode)) return undefined;
  if (isLocalHost(url)) return mode === null ? false : undefined;
  return "require";
}

/** `{ ssl }` to spread into the postgres() options; empty when the URL decides. */
export function sslOptions(url: string): { ssl?: false | "require" } {
  const ssl = sslOption(url);
  return ssl === undefined ? {} : { ssl };
}
