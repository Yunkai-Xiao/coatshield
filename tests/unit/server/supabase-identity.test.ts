import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createSupabaseIdentity } from "@/server/auth/supabase/identity";
import { IdentityError, type IdentityProvider } from "@/server/auth/types";
import { startFakeGoTrue, type FakeGoTrue } from "../../helpers/fake-gotrue";

let fake: FakeGoTrue;
let identity: IdentityProvider;

beforeEach(async () => {
  fake = await startFakeGoTrue();
  identity = createSupabaseIdentity({ url: fake.url, key: "test-key" });
});

afterEach(async () => {
  await fake.close();
});

async function kindOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (err) {
    if (err instanceof IdentityError) return err.kind;
    throw err;
  }
  return "resolved";
}

const WRONG = { email: "z@example.test", code: "999999" };

describe("createSupabaseIdentity", () => {
  test("send, then verify by email and code", async () => {
    await identity.sendSignInEmail("groomer@example.test");
    expect(fake.outbox).toHaveLength(1);
    const { code } = fake.outbox[0];
    const result = await identity.verifyEmail({ email: "groomer@example.test", code });
    expect(result.email).toBe("groomer@example.test");
    expect(result.subject).toMatch(/^[0-9a-f-]{36}$/);
  });

  test("a code works once", async () => {
    await identity.sendSignInEmail("a@example.test");
    const proof = { email: "a@example.test", code: fake.outbox[0].code };
    await identity.verifyEmail(proof);
    expect(await kindOf(identity.verifyEmail(proof))).toBe("invalid_token");
  });

  test("provider failures map to kinds", async () => {
    fake.failNext("rate");
    expect(await kindOf(identity.sendSignInEmail("a@example.test"))).toBe("rate_limited");
    fake.failNext("reject");
    expect(await kindOf(identity.sendSignInEmail("a@example.test"))).toBe("rejected");
    fake.failNext("down");
    expect(await kindOf(identity.sendSignInEmail("a@example.test"))).toBe("unavailable");
    fake.failNext("rate");
    expect(await kindOf(identity.verifyEmail(WRONG))).toBe("rate_limited");
    fake.failNext("down");
    expect(await kindOf(identity.verifyEmail(WRONG))).toBe("unavailable");
    expect(await kindOf(identity.verifyEmail(WRONG))).toBe("invalid_token");
  });

  test("a wrong URL or key is unavailable, never a per-address refusal", async () => {
    fake.failNext("notFound");
    expect(await kindOf(identity.sendSignInEmail("a@example.test"))).toBe("unavailable");
    fake.failNext("notFound");
    expect(await kindOf(identity.verifyEmail(WRONG))).toBe("unavailable");
    const noKey = createSupabaseIdentity({ url: fake.url, key: "" });
    expect(await kindOf(noKey.sendSignInEmail("a@example.test"))).toBe("unavailable");
    expect(await kindOf(noKey.verifyEmail(WRONG))).toBe("unavailable");
    expect(fake.outbox).toHaveLength(0);
  });

  test("a disabled email provider (422 email_provider_disabled) is unavailable, not a refusal", async () => {
    fake.failNext("providerDisabled");
    expect(await kindOf(identity.sendSignInEmail("a@example.test"))).toBe("unavailable");
    fake.failNext("reject");
    expect(await kindOf(identity.sendSignInEmail("a@example.test"))).toBe("rejected");
  });

  test("a closed server is unavailable", async () => {
    await fake.close();
    expect(await kindOf(identity.sendSignInEmail("a@example.test"))).toBe("unavailable");
  });

  test("a 200 that is not a user is unavailable", async () => {
    const odd = createSupabaseIdentity({
      url: "https://ref.supabase.test",
      key: "k",
      fetchImpl: async () => new Response(JSON.stringify({ user: { id: "nope" } }), { status: 200 }),
    });
    expect(await kindOf(odd.verifyEmail(WRONG))).toBe("unavailable");
  });

  test("the error message is the kind only", async () => {
    fake.failNext("reject");
    const err = await identity.sendSignInEmail("a@example.test").catch((e: unknown) => e);
    expect((err as Error).message).toBe("rejected");
  });

  test("only https, or http on this machine", () => {
    expect(() => createSupabaseIdentity({ url: "http://example.com", key: "k" })).toThrow();
    expect(() => createSupabaseIdentity({ url: "not a url", key: "k" })).toThrow();
    expect(() => createSupabaseIdentity({ url: "https://ref.supabase.co", key: "k" })).not.toThrow();
  });

  test("requests carry the apikey header, no bearer and no cookie", async () => {
    await identity.sendSignInEmail("a@example.test");
    await identity.verifyEmail({ email: "a@example.test", code: fake.outbox[0].code });
    expect(fake.requests.map((r) => r.path)).toEqual(["/auth/v1/otp", "/auth/v1/verify"]);
    for (const r of fake.requests) {
      expect(r.headers.apikey).toBe("test-key");
      expect(r.headers.authorization).toBeUndefined();
      expect(r.headers.cookie).toBeUndefined();
    }
  });
});
