// The test login set without a database: it stays off (it needs Postgres for its session).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";

type Routes = typeof import("./routes");
type Visitor = typeof import("../helpers/visitor");

describe("test login without a database", () => {
  const email = `tl-${randomUUID().slice(0, 8)}@example.test`;
  const password = randomUUID();
  let routes: Routes;
  let visitor: Visitor;

  beforeAll(async () => {
    vi.stubEnv("AUTH_TEST_LOGIN_EMAIL", email);
    vi.stubEnv("AUTH_TEST_LOGIN_PASSWORD", password);
    vi.resetModules();
    routes = await import("./routes");
    visitor = await import("../helpers/visitor");
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  test("GET /me reports sign-in off", async () => {
    const res = await visitor.call(null, () => routes.me.GET());
    expect(await res.json()).toEqual({ auth: { enabled: false, methods: [] }, user: null, salon: null });
  });

  test("the right pair → 503 auth_unavailable, and no cookie", async () => {
    const browser = visitor.newVisitor();
    const res = await visitor.call(browser, () =>
      routes.authPassword.POST(
        visitor.jsonRequest("POST", "/api/v1/auth/password", { email, password }, { origin: "http://test.local" }),
      ),
    );
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe("auth_unavailable");
    expect(browser.setCalls.some((c) => c.name === "cs_session")).toBe(false);
  });
});
