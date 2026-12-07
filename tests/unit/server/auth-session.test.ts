import { afterEach, describe, expect, test, vi } from "vitest";
import { authCookies } from "@/server/auth/session";
import { DEMO_COOKIE, ensureDemoSession } from "@/server/demo-session";
import {
  resetFakeHeaders,
  runAsVisitor,
  setRequestHeaders,
  type FakeVisitor,
} from "../../helpers/fake-next-headers";
import { SESSION_COOKIE } from "@/shared/auth/constants";

const onCloudflare = () => vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
const visitor = (): FakeVisitor => ({ jar: new Map(), setCalls: [] });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  resetFakeHeaders();
});

describe("authCookies().clientIp()", () => {
  test("off Cloudflare: the first x-forwarded-for entry; cf-connecting-ip is ignored", async () => {
    setRequestHeaders({ "x-forwarded-for": "1.2.3.4, 9.9.9.9", "cf-connecting-ip": "5.6.7.8" });
    expect(await authCookies().clientIp()).toBe("1.2.3.4");
  });

  test("on Cloudflare: cf-connecting-ip wins over a spoofed x-forwarded-for", async () => {
    onCloudflare();
    setRequestHeaders({ "x-forwarded-for": "1.1.1.1", "cf-connecting-ip": "5.6.7.8" });
    expect(await authCookies().clientIp()).toBe("5.6.7.8");
  });

  test("on Cloudflare without cf-connecting-ip: unknown", async () => {
    onCloudflare();
    setRequestHeaders({ "x-forwarded-for": "1.1.1.1" });
    expect(await authCookies().clientIp()).toBe("unknown");
  });
});

describe("cookie Secure flag", () => {
  test("session cookie: Secure on Cloudflare without x-forwarded-proto", async () => {
    onCloudflare();
    const v = visitor();
    await runAsVisitor(v, () => authCookies().set("t", new Date(Date.now() + 60_000)));
    const call = v.setCalls.find((c) => c.name === SESSION_COOKIE);
    expect(call?.options).toMatchObject({ secure: true, httpOnly: true, sameSite: "lax" });
  });

  test("demo cookie: Secure on Cloudflare without x-forwarded-proto", async () => {
    onCloudflare();
    const v = visitor();
    await runAsVisitor(v, () => ensureDemoSession());
    const call = v.setCalls.find((c) => c.name === DEMO_COOKIE);
    expect(call?.options).toMatchObject({ secure: true, httpOnly: true });
  });

  test("off Cloudflare, plain http: the demo cookie is not Secure", async () => {
    const v = visitor();
    await runAsVisitor(v, () => ensureDemoSession());
    const call = v.setCalls.find((c) => c.name === DEMO_COOKIE);
    expect(call?.options).toMatchObject({ secure: false });
  });

  test("off Cloudflare, plain http: the session cookie is not Secure", async () => {
    const v = visitor();
    await runAsVisitor(v, () => authCookies().set("t", new Date(Date.now() + 60_000)));
    const call = v.setCalls.find((c) => c.name === SESSION_COOKIE);
    expect(call?.options).toMatchObject({ secure: false });
  });

  test("off Cloudflare behind an HTTPS proxy: the session cookie is Secure", async () => {
    setRequestHeaders({ "x-forwarded-proto": "https" });
    const v = visitor();
    await runAsVisitor(v, () => authCookies().set("t", new Date(Date.now() + 60_000)));
    const call = v.setCalls.find((c) => c.name === SESSION_COOKIE);
    expect(call?.options).toMatchObject({ secure: true });
  });
});
