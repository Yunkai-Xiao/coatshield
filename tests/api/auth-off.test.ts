// The sign-in API with no database and no Supabase settings (local dev, CI's check job, the
// browser suite): /me says sign-in is off, the mutations answer 503, the CSRF guard still runs.
import { describe, expect, test } from "vitest";
import { call, jsonRequest, newVisitor } from "../helpers/visitor";
import { authConfirm, authEmail, authLogout, authPassword, me } from "./routes";

const SAME_ORIGIN = { origin: "http://test.local" };

describe("auth API with sign-in off", () => {
  test("GET /me reports sign-in off", async () => {
    const res = await call(null, () => me.GET());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ auth: { enabled: false, methods: [] }, user: null, salon: null });
  });

  test.each([
    ["email", () => authEmail.POST(jsonRequest("POST", "/api/v1/auth/email", { email: "a@example.test" }, SAME_ORIGIN))],
    ["confirm", () => authConfirm.POST(jsonRequest("POST", "/api/v1/auth/confirm", { email: "a@example.test", code: "123456" }, SAME_ORIGIN))],
    ["password", () => authPassword.POST(jsonRequest("POST", "/api/v1/auth/password", { email: "a@example.test", password: "not-configured" }, SAME_ORIGIN))],
  ])("POST %s → 503 auth_unavailable", async (_name, send) => {
    const res = await call(null, send);
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect((await res.json()).code).toBe("auth_unavailable");
  });

  test("logout works with sign-in off and clears a stale cookie", async () => {
    const visitor = newVisitor();
    visitor.jar.set("cs_session", "v1." + "a".repeat(43));
    const res = await call(visitor, () =>
      authLogout.POST(jsonRequest("POST", "/api/v1/auth/logout", {}, SAME_ORIGIN))
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const cleared = visitor.setCalls.find((c) => c.name === "cs_session");
    expect(cleared?.value).toBe("");
    expect(cleared?.options).toMatchObject({ maxAge: 0, httpOnly: true, path: "/" });
  });

  test.each([
    ["email", authEmail.POST, { email: "a@example.test" }],
    ["confirm", authConfirm.POST, { email: "a@example.test", code: "123456" }],
    ["password", authPassword.POST, { email: "a@example.test", password: "x" }],
    ["logout", authLogout.POST, {}],
  ])("POST %s without a same-origin Origin → 403 bad_origin", async (name, post, body) => {
    for (const headers of [{}, { origin: "https://evil.test" }, { origin: "null" }] as Record<string, string>[]) {
      const res = await call(null, () => post(jsonRequest("POST", `/api/v1/auth/${name}`, body, headers)));
      expect(res.status).toBe(403);
      expect((await res.json()).code).toBe("bad_origin");
    }
  });

  test("an empty password → 400 invalid_body", async () => {
    const res = await call(null, () =>
      authPassword.POST(jsonRequest("POST", "/api/v1/auth/password", { email: "a@example.test", password: "" }, SAME_ORIGIN))
    );
    expect(res.status).toBe(400);
    expect((await res.json()).code).toBe("invalid_body");
  });

  test("a text/plain body → 415", async () => {
    const res = await call(null, () =>
      authLogout.POST(
        new Request("http://test.local/api/v1/auth/logout", {
          method: "POST",
          headers: { "content-type": "text/plain", ...SAME_ORIGIN },
          body: "{}",
        })
      )
    );
    expect(res.status).toBe(415);
  });
});
