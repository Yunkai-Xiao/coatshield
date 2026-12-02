// A stand-in for Supabase Auth's two sign-in endpoints, on 127.0.0.1 (tests only; no src file
// imports it). It behaves as src/server/auth/supabase/identity.ts expects the real one to:
//   POST /auth/v1/otp     { email, create_user } -> 200 {}, records a 6-digit code
//   POST /auth/v1/verify  { type: "email", email, token }
//                         -> 200 { access_token, user: { id, email } }; each email works once; else 403
//   401 for a missing apikey header, 404 for any other path (a misconfigured URL)
//   GET  /__outbox        -> the recorded emails, for the browser tests
import { createHash, randomInt } from "node:crypto";
import http from "node:http";
import type { AddressInfo } from "node:net";

export interface OutboxEntry {
  email: string;
  code: string;
}

/** The emailed link's path, as supabase/templates/*.html build it (the browser decodes &amp;). */
export const confirmLinkPath = (mail: OutboxEntry): string =>
  `/auth/confirm#email=${encodeURIComponent(mail.email)}&code=${mail.code}`;

export type FakeFailure = "rate" | "down" | "reject" | "notFound" | "providerDisabled";

export interface FakeGoTrue {
  url: string;
  outbox: OutboxEntry[];
  /** Requests received, without bodies: method, path and the headers the adapter sent. */
  requests: { method: string; path: string; headers: http.IncomingHttpHeaders }[];
  /** The next request (any endpoint) fails this way. */
  failNext(kind: FakeFailure): void;
  close(): Promise<void>;
}

/** A stable UUID per address, shaped like a v4 UUID. */
function userId(email: string): string {
  const h = createHash("sha256").update(email).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function readBody(req: http.IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => chunks.push(c));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")) as Record<string, unknown>);
      } catch {
        resolve({});
      }
    });
  });
}

export async function startFakeGoTrue(): Promise<FakeGoTrue> {
  const outbox: OutboxEntry[] = [];
  const requests: FakeGoTrue["requests"] = [];
  // One email = one sign-in.
  const used = new Set<OutboxEntry>();
  let failure: FakeFailure | null = null;

  const send = (res: http.ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };

  const server = http.createServer(async (req, res) => {
    const path = (req.url ?? "/").split("?")[0];
    if (req.method === "GET" && path === "/__outbox") return send(res, 200, outbox);
    requests.push({ method: req.method ?? "", path, headers: req.headers });
    const body = await readBody(req);
    const fail = failure;
    failure = null;
    if (fail === "rate") return send(res, 429, { code: 429, msg: "rate limited" });
    if (fail === "down") return send(res, 500, { code: 500, msg: "down" });
    if (fail === "reject") {
      return send(res, 400, { code: 400, error_code: "email_address_not_authorized", msg: "Email address not authorized" });
    }
    if (fail === "providerDisabled") {
      return send(res, 422, { code: 422, error_code: "email_provider_disabled", msg: "Email logins are disabled" });
    }
    if (fail === "notFound") return send(res, 404, { code: 404, msg: "not found" });
    if (!req.headers.apikey) return send(res, 401, { code: 401, msg: "no apikey" });

    if (req.method === "POST" && path === "/auth/v1/otp") {
      const email = typeof body.email === "string" ? body.email.toLowerCase() : "";
      if (!email.includes("@")) return send(res, 400, { code: 400, msg: "invalid email" });
      outbox.push({ email, code: String(randomInt(0, 1_000_000)).padStart(6, "0") });
      return send(res, 200, {});
    }

    if (req.method === "POST" && path === "/auth/v1/verify") {
      if (body.type !== "email") return send(res, 400, { code: 400, msg: "bad type" });
      const match = outbox.find(
        (e) => typeof body.email === "string" && e.email === body.email.toLowerCase() && e.code === body.token
      );
      if (!match || used.has(match)) {
        return send(res, 403, { code: 403, error_code: "otp_expired", msg: "expired or invalid" });
      }
      used.add(match);
      return send(res, 200, {
        access_token: "fake-access",
        refresh_token: "fake-refresh",
        token_type: "bearer",
        expires_in: 3600,
        user: { id: userId(match.email), email: match.email, aud: "authenticated" },
      });
    }

    send(res, 404, { code: 404, msg: "not found" });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  let closed = false;
  return {
    url: `http://127.0.0.1:${port}`,
    outbox,
    requests,
    failNext(kind) {
      failure = kind;
    },
    close: () =>
      closed
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            closed = true;
            server.closeAllConnections();
            server.close(() => resolve());
          }),
  };
}
