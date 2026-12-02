// Waiver and vaccine integrity on a real database (A2 + F1): old rows still read, the database
// refuses a malformed hash, an edited stored text is detected, and verifications are scoped,
// expire, are single-use under concurrency and go with their sandbox.
import { randomBytes } from "node:crypto";
import { beforeAll, expect, test } from "vitest";
import type { IntakeRecord } from "@/lib/types";
import { DEMO_TTL_MS, newDemoSid } from "@/server/demo-sid";
import { toIntakeDTO } from "@/server/dto";
import { sandboxKey } from "@/server/repos/postgres/mapping";
import { createPostgresRepos } from "@/server/repos/postgres/repos";
import type { VaccineVerification, WriteScope } from "@/server/repos/types";
import { makeIntakeRecord, makeSealedIntakeRecord } from "../helpers/fixtures";
import { createTestSalon, describeDb, useTestSql } from "./helpers";

const OLD_SEED = makeIntakeRecord({ id: "cs-oldrow", createdAt: "2026-11-01T10:00:00.000Z" });

const newScope = (): WriteScope => ({ sandboxId: newDemoSid(Date.now()) });

let counter = 0;
function record(slug: string, overrides: Partial<IntakeRecord> = {}): IntakeRecord {
  counter += 1;
  return makeSealedIntakeRecord({
    id: `cs-int${String(counter).padStart(5, "0")}`,
    salonSlug: slug,
    createdAt: new Date(Date.parse("2031-01-01T00:00:00Z") + counter * 1000).toISOString(),
    ...overrides,
  });
}

function verification(ttlMs = 60 * 60 * 1000): VaccineVerification {
  const now = Date.now();
  return {
    id: `vv-${randomBytes(16).toString("hex")}`,
    issuedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + ttlMs).toISOString(),
    result: {
      clinicName: "DB Clinic",
      rabiesExpiry: "2030-01-01",
      dhppExpiry: "2030-01-01",
      bordetellaExpiry: "2030-01-01",
      confidence: 0.88,
      providerUsed: "demo",
    },
  };
}

describeDb("waiver and vaccine integrity on Postgres", () => {
  const db = useTestSql({ max: 6 });
  let salon: { salonId: string; slug: string };
  let other: { salonId: string; slug: string };

  beforeAll(async () => {
    salon = await createTestSalon(db(), [OLD_SEED]);
    other = await createTestSalon(db());
  });

  const repos = (salonId = salon.salonId) => createPostgresRepos({ sql: db(), salonId });

  test("D2 a row written before this change reads back unchanged and its DTO says not_stored", async () => {
    const [listed] = await repos().intakes.list({ sandboxId: null });
    expect(listed).toEqual({ ...OLD_SEED, salonSlug: salon.slug });
    const dto = toIntakeDTO(listed);
    expect(dto.waiver.agreementCheck).toBe("not_stored");
    expect(dto.waiver).not.toHaveProperty("agreementText");
    expect(dto.vaccine).not.toHaveProperty("verifiedAt");
  });

  test("D2b a sealed record round-trips exactly and checks ok", async () => {
    const scope = newScope();
    const sealed = record(salon.slug);
    await repos().intakes.add(scope, sealed);
    const listed = (await repos().intakes.list(scope)).find((i) => i.id === sealed.id);
    expect(listed).toEqual(sealed);
    expect(toIntakeDTO(listed!).waiver.agreementCheck).toBe("ok");
  });

  test("D3 the database refuses a malformed agreementSha256", async () => {
    const bad = record(salon.slug);
    bad.waiver.agreementSha256 = "xyz";
    await expect(repos().intakes.add(newScope(), bad)).rejects.toMatchObject({ code: "23514" });
    const nullHash = record(salon.slug);
    (nullHash.waiver as unknown as Record<string, unknown>).agreementSha256 = null;
    await expect(repos().intakes.add(newScope(), nullHash)).rejects.toMatchObject({ code: "23514" });
    const numberHash = record(salon.slug);
    (numberHash.waiver as unknown as Record<string, unknown>).agreementSha256 = 123;
    await expect(repos().intakes.add(newScope(), numberHash)).rejects.toMatchObject({ code: "23514" });
    const upper = record(salon.slug);
    upper.waiver.agreementSha256 = upper.waiver.agreementSha256!.toUpperCase();
    await expect(repos().intakes.add(newScope(), upper)).rejects.toMatchObject({ code: "23514" });
  });

  test("D4 an edited stored text is reported as mismatch", async () => {
    const scope = newScope();
    const sealed = record(salon.slug);
    await repos().intakes.add(scope, sealed);
    await db()`
      update app.intakes
      set waiver = jsonb_set(waiver, '{agreementText}', to_jsonb(${"Edited after signing"}::text))
      where salon_id = ${salon.salonId} and sandbox_id = ${sandboxKey(scope.sandboxId)} and public_id = ${sealed.id}
    `;
    const listed = (await repos().intakes.list(scope)).find((i) => i.id === sealed.id)!;
    expect(listed.waiver.agreementText).toBe("Edited after signing");
    expect(toIntakeDTO(listed).waiver.agreementCheck).toBe("mismatch");
  });

  test("D5 a verification is visible only to its sandbox and its salon", async () => {
    const scope = newScope();
    const v = verification();
    await repos().vaccineVerifications.issue(scope, v);
    const now = new Date();
    expect(await repos().vaccineVerifications.find(scope, v.id, now)).toEqual(v);
    expect(await repos().vaccineVerifications.find(newScope(), v.id, now)).toBeNull();
    expect(await repos().vaccineVerifications.find({ sandboxId: null }, v.id, now)).toBeNull();
    expect(await repos(other.salonId).vaccineVerifications.find(scope, v.id, now)).toBeNull();
    const rows = await db()`select salon_id, sandbox_id from app.vaccine_verifications where id = ${v.id}`;
    expect(rows).toEqual([{ salon_id: salon.salonId, sandbox_id: sandboxKey(scope.sandboxId) }]);
  });

  test("D6 an expired verification is not found, and an add that references it saves no intake", async () => {
    const scope = newScope();
    const v = verification();
    await repos().vaccineVerifications.issue(scope, v);
    await db()`update app.vaccine_verifications set expires_at = now() - interval '1 minute' where id = ${v.id}`;
    // The repo is asked with the app's clock, which is now after the database's expiry.
    expect(await repos().vaccineVerifications.find(scope, v.id, new Date())).toBeNull();
    const card = record(salon.slug);
    await expect(
      repos().intakes.add(scope, card, { consumeVerificationId: v.id, now: new Date() })
    ).rejects.toMatchObject({ status: 409, code: "vaccine_verification_unavailable" });
    expect(await db()`select 1 from app.intakes where public_id = ${card.id}`).toHaveLength(0);
  });

  test("D7 two adds racing for one verification: exactly one card is stored, the other is 409", async () => {
    const scope = newScope();
    const v = verification();
    await repos().vaccineVerifications.issue(scope, v);
    const cards = [record(salon.slug), record(salon.slug)];
    const results = await Promise.allSettled(
      cards.map((card) => repos().intakes.add(scope, card, { consumeVerificationId: v.id, now: new Date() }))
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toMatchObject({ status: 409, code: "vaccine_verification_unavailable" });
    const stored = await db()`
      select public_id from app.intakes where public_id in ${db()(cards.map((c) => c.id))}
    `;
    expect(stored).toHaveLength(1);
    const [used] = await db()`select consumed_at, consumed_by_public_id from app.vaccine_verifications where id = ${v.id}`;
    expect(used.consumed_at).not.toBeNull();
    expect(used.consumed_by_public_id).toBe(stored[0].public_id);
  });

  test("D8 deleting a sandbox deletes its verifications", async () => {
    const scope = newScope();
    await repos().vaccineVerifications.issue(scope, verification());
    await repos().vaccineVerifications.issue(scope, verification());
    const key = sandboxKey(scope.sandboxId);
    expect(await db()`select 1 from app.vaccine_verifications where sandbox_id = ${key}`).toHaveLength(2);
    await db()`delete from app.demo_sandboxes where id = ${key}`;
    expect(await db()`select 1 from app.vaccine_verifications where sandbox_id = ${key}`).toHaveLength(0);
  });

  test("D8b a verification issued to a sandbox that has since expired is not found", async () => {
    const scope = newScope();
    const v = verification(3 * DEMO_TTL_MS);
    await repos().vaccineVerifications.issue(scope, v);
    await db()`
      update app.demo_sandboxes set expires_at = now() - interval '1 minute'
      where id = ${sandboxKey(scope.sandboxId)}
    `;
    expect(await repos().vaccineVerifications.find(scope, v.id, new Date())).toBeNull();
  });
});
