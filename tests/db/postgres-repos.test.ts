// The Postgres repos against a real database: the shared repo contract, then the demo-sandbox
// rules the contract does not cover (seed copies, caps, expiry, concurrency, cascade).
import { randomUUID } from "node:crypto";
import { beforeAll, expect, test, vi } from "vitest";
import type { IntakeRecord } from "@/lib/types";
import { DEMO_TTL_MS, newDemoSid } from "@/server/demo-sid";
import { payloadBytes, sandboxKey } from "@/server/repos/postgres/mapping";
import { createPostgresRepos, type PostgresLimits } from "@/server/repos/postgres/repos";
import type { WriteScope } from "@/server/repos/types";
import { makeIntakeRecord } from "../helpers/fixtures";
import { repoContract } from "../unit/server/repo-contract";
import { connectTestDb } from "./env";
import { createTestSalon, describeDb, useTestSql } from "./helpers";

const SEEDS: IntakeRecord[] = [
  makeIntakeRecord({ id: "cs-seeda", createdAt: "2026-11-01T10:00:00.000Z" }),
  makeIntakeRecord({ id: "cs-seedb", createdAt: "2026-11-02T10:00:00.000Z", ownerName: "Seed B" }),
];

const newScope = (): WriteScope => ({ sandboxId: newDemoSid(Date.now()) });
const NOBODY = { sandboxId: null };

let counter = 0;
function record(slug: string, overrides: Partial<IntakeRecord> = {}): IntakeRecord {
  counter += 1;
  return makeIntakeRecord({
    id: `cs-pg${String(counter).padStart(5, "0")}`,
    salonSlug: slug,
    createdAt: new Date(Date.parse("2031-01-01T00:00:00Z") + counter * 1000).toISOString(),
    ...overrides,
  });
}

describeDb("postgres repos", () => {
  const db = useTestSql();
  let salon: { salonId: string; slug: string };

  beforeAll(async () => {
    salon = await createTestSalon(db(), SEEDS);
  });

  const repos = (limits?: Partial<PostgresLimits>, salonId = salon.salonId) =>
    createPostgresRepos({ sql: db(), salonId, limits });

  repoContract("postgres", () => ({
    repos: repos(),
    baseline: 2,
    scopeA: newScope(),
    scopeB: newScope(),
    salonSlug: salon.slug,
  }));

  test("the shared rows read back exactly (createdAt in UTC form)", async () => {
    const listed = await repos().intakes.list(NOBODY);
    expect(listed).toEqual(
      [...SEEDS].reverse().map((seed) => ({ ...seed, salonSlug: salon.slug }))
    );
  });

  test("seed copies: a sandbox's changes to a sample card stay in that sandbox", async () => {
    const r = repos();
    const a = newScope();
    const b = newScope();
    const patched = await r.intakes.update(a, "cs-seeda", { status: "approved" });
    expect(patched?.status).toBe("approved");
    expect((await r.intakes.list(a)).find((i) => i.id === "cs-seeda")?.status).toBe("approved");
    expect((await r.intakes.list(b)).find((i) => i.id === "cs-seeda")?.status).toBe("pending");
    expect((await r.intakes.list(NOBODY)).find((i) => i.id === "cs-seeda")?.status).toBe("pending");

    expect(await r.intakes.remove(a, "cs-seeda")).toBe(true);
    expect(await r.intakes.exists(a, "cs-seeda")).toBe(false);
    expect(await r.intakes.exists(b, "cs-seeda")).toBe(true);
    expect(await r.intakes.exists(NOBODY, "cs-seeda")).toBe(true);

    const [{ n }] = await db()<{ n: number }[]>`
      select count(*)::int as n from app.intakes where salon_id = ${salon.salonId} and sandbox_id is null
    `;
    expect(n).toBe(2);
  });

  test("cap: a sandbox keeps its newest own cards", async () => {
    const r = repos({ intakesPerSandbox: 3 });
    const scope = newScope();
    const added = [];
    for (let i = 0; i < 4; i += 1) added.push(await r.intakes.add(scope, record(salon.slug)));
    const ids = (await r.intakes.list(scope)).map((i) => i.id);
    expect(ids).toHaveLength(3 + 2);
    expect(ids).not.toContain(added[0].id);
    for (const kept of added.slice(1)) expect(ids).toContain(kept.id);
    expect(ids).toContain("cs-seeda");
    expect(ids).toContain("cs-seedb");
  });

  test("expiry: an expired sandbox reads as no sandbox and is deleted by the next new one", async () => {
    const r = repos();
    const scope = newScope();
    await r.intakes.add(scope, record(salon.slug));
    await r.salons.updatePolicy(scope, { dematRatePer15Min: 77 });
    const key = sandboxKey(scope.sandboxId);
    await db()`update app.demo_sandboxes set expires_at = now() - interval '1 minute' where id = ${key}`;

    expect(await r.intakes.list(scope)).toEqual(await r.intakes.list(NOBODY));
    expect(await r.salons.get(scope)).toEqual(await r.salons.get(NOBODY));
    // Nothing is written under an expired sandbox (409 session_expired; the cookie is gone too).
    await expect(r.intakes.add(scope, record(salon.slug))).rejects.toMatchObject({
      status: 409,
      code: "session_expired",
    });

    await r.intakes.add(newScope(), record(salon.slug));
    const rows = await db()`select 1 from app.demo_sandboxes where id = ${key}`;
    expect(rows).toHaveLength(0);
    const orphans = await db()`select 1 from app.intakes where sandbox_id = ${key}`;
    expect(orphans).toHaveLength(0);
  });

  test("sandbox cap: a salon keeps its most recently updated sandboxes", async () => {
    const own = await createTestSalon(db(), SEEDS);
    const r = repos({ maxSandboxes: 3 }, own.salonId);
    const scopes = [newScope(), newScope(), newScope(), newScope(), newScope()];
    for (const scope of scopes) await r.intakes.add(scope, record(own.slug));
    const [{ n }] = await db()<{ n: number }[]>`
      select count(*)::int as n from app.demo_sandboxes where salon_id = ${own.salonId}
    `;
    expect(n).toBe(3);
    const last = scopes[scopes.length - 1];
    expect(await r.intakes.list(last)).toHaveLength(2 + 1);
    expect(await r.intakes.list(scopes[0])).toHaveLength(2); // evicted: back to the shared rows
  });

  test("byte cap: an add evicts the least recently updated other sandbox", async () => {
    const own = await createTestSalon(db(), SEEDS);
    const plain = repos({}, own.salonId);
    const [s1, s2, s3] = [newScope(), newScope(), newScope()];
    await plain.intakes.add(s1, record(own.slug));
    await plain.intakes.add(s2, record(own.slug));
    const [{ total }] = await db()<{ total: number }[]>`
      select coalesce(sum(payload_bytes), 0)::int as total from app.intakes
      where salon_id = ${own.salonId} and sandbox_id is not null
    `;
    expect(total).toBeGreaterThan(0);

    // Room for two sandboxes' payload, not three.
    const capped = repos({ maxBytes: total + 100 }, own.salonId);
    await capped.intakes.add(s3, record(own.slug));
    const alive = async (scope: WriteScope) =>
      (await db()`select 1 from app.demo_sandboxes where id = ${sandboxKey(scope.sandboxId)}`).length === 1;
    expect(await alive(s1)).toBe(false);
    expect(await alive(s2)).toBe(true);
    expect(await alive(s3)).toBe(true);
    expect(await capped.intakes.list(s3)).toHaveLength(2 + 1);
  });

  test("concurrency: parallel first writes create one sandbox with one seed copy", async () => {
    const r = repos({ intakesPerSandbox: 3 });
    const scope = newScope();
    await Promise.all(Array.from({ length: 5 }, () => r.intakes.add(scope, record(salon.slug))));
    expect(await r.intakes.list(scope)).toHaveLength(2 + 3);
    const [{ n }] = await db()<{ n: number }[]>`
      select count(*)::int as n from app.intakes
      where sandbox_id = ${sandboxKey(scope.sandboxId)} and source = 'seed'
    `;
    expect(n).toBe(2);
  });

  test("cascade: deleting a sandbox deletes its rows", async () => {
    const r = repos();
    const scope = newScope();
    await r.intakes.add(scope, record(salon.slug));
    const key = sandboxKey(scope.sandboxId);
    expect(await db()`select 1 from app.intakes where sandbox_id = ${key}`).toHaveLength(3);
    await db()`delete from app.demo_sandboxes where id = ${key}`;
    expect(await db()`select 1 from app.intakes where sandbox_id = ${key}`).toHaveLength(0);
  });

  test("an unknown salon is an error, not an empty salon", async () => {
    await expect(repos({}, randomUUID()).salons.get(NOBODY)).rejects.toThrow("Salon is not seeded");
  });

  test("the database stores the sandbox key, never the cookie value", async () => {
    const r = repos();
    const scope = newScope();
    await r.salons.updatePolicy(scope, { cancellationHours: 24 });
    expect(await db()`select 1 from app.demo_sandboxes where id = ${scope.sandboxId}`).toHaveLength(0);
    expect(
      await db()`select 1 from app.demo_sandboxes where id = ${sandboxKey(scope.sandboxId)}`
    ).toHaveLength(1);
  });

  test("an expired cookie value is never written under, even for a new sandbox", async () => {
    const r = repos();
    const expired = { sandboxId: newDemoSid(Date.now() - DEMO_TTL_MS - 60_000) };
    await expect(r.intakes.add(expired, record(salon.slug))).rejects.toMatchObject({
      status: 409,
      code: "session_expired",
    });
    await expect(r.salons.updatePolicy(expired, { cancellationHours: 1 })).rejects.toMatchObject({
      code: "session_expired",
    });
    expect(await db()`select 1 from app.demo_sandboxes where id = ${sandboxKey(expired.sandboxId)}`).toHaveLength(0);
  });

  test("a sandbox evicted under a visitor is created again on their next write", async () => {
    const r = repos();
    const scope = newScope();
    await r.intakes.add(scope, record(salon.slug));
    await db()`delete from app.demo_sandboxes where id = ${sandboxKey(scope.sandboxId)}`;
    const again = await r.intakes.add(scope, record(salon.slug));
    const ids = (await r.intakes.list(scope)).map((i) => i.id);
    expect(ids).toEqual([again.id, "cs-seedb", "cs-seeda"]);
  });

  test("sandbox cap holds when new sandboxes are created at the same time", async () => {
    const own = await createTestSalon(db(), SEEDS);
    const r = repos({ maxSandboxes: 3 }, own.salonId);
    await r.intakes.add(newScope(), record(own.slug));
    await r.intakes.add(newScope(), record(own.slug)); // one below the cap
    await Promise.all([newScope(), newScope(), newScope()].map((s) => r.intakes.add(s, record(own.slug))));
    const [{ n }] = await db()<{ n: number }[]>`
      select count(*)::int as n from app.demo_sandboxes where salon_id = ${own.salonId}
    `;
    expect(n).toBe(3);
  });

  test("payload_bytes follows note edits, and a growing edit enforces the byte ceiling", async () => {
    const own = await createTestSalon(db(), SEEDS);
    const plain = repos({}, own.salonId);
    const [s1, s2] = [newScope(), newScope()];
    await plain.intakes.add(s1, record(own.slug));
    const card = await plain.intakes.add(s2, record(own.slug));
    const [{ total }] = await db()<{ total: number }[]>`
      select coalesce(sum(payload_bytes), 0)::int as total from app.intakes
      where salon_id = ${own.salonId} and sandbox_id is not null
    `;

    const capped = repos({ maxBytes: total + 100 }, own.salonId);
    const updated = await capped.intakes.update(s2, card.id, { internalGroomerNote: "n".repeat(5000) });
    expect(updated?.internalGroomerNote).toHaveLength(5000);
    const [{ bytes }] = await db()<{ bytes: number }[]>`
      select payload_bytes as bytes from app.intakes
      where sandbox_id = ${sandboxKey(s2.sandboxId)} and public_id = ${card.id}
    `;
    expect(bytes).toBe(payloadBytes(updated!));
    // Over the ceiling now: the least recently updated other sandbox (s1) is evicted.
    expect(await db()`select 1 from app.demo_sandboxes where id = ${sandboxKey(s1.sandboxId)}`).toHaveLength(0);
    expect(await db()`select 1 from app.demo_sandboxes where id = ${sandboxKey(s2.sandboxId)}`).toHaveLength(1);
  });

  test("cleanup of expired sandboxes stays inside the writing salon", async () => {
    const other = await createTestSalon(db(), SEEDS);
    const otherScope = newScope();
    await repos({}, other.salonId).intakes.add(otherScope, record(other.slug));
    const otherKey = sandboxKey(otherScope.sandboxId);
    await db()`update app.demo_sandboxes set expires_at = now() - interval '1 minute' where id = ${otherKey}`;

    // A new sandbox in this test's salon must not delete the other salon's (expired) row.
    await repos().intakes.add(newScope(), record(salon.slug));
    expect(await db()`select 1 from app.demo_sandboxes where id = ${otherKey}`).toHaveLength(1);

    // A new sandbox in the other salon cleans up its own.
    await repos({}, other.salonId).intakes.add(newScope(), record(other.slug));
    expect(await db()`select 1 from app.demo_sandboxes where id = ${otherKey}`).toHaveLength(0);
  });

  test("an id the app still accepts but the database clock says has expired creates nothing", async () => {
    const r = repos();
    // Expired a second ago by the database's clock; the app's clock is made to run 5 s behind.
    const scope = { sandboxId: newDemoSid(Date.now() - DEMO_TTL_MS - 1000) };
    const realNow = Date.now.bind(Date);
    const spy = vi.spyOn(Date, "now").mockImplementation(() => realNow() - 5000);
    try {
      await expect(r.intakes.add(scope, record(salon.slug))).rejects.toMatchObject({
        status: 409,
        code: "session_expired",
      });
    } finally {
      spy.mockRestore();
    }
    const key = sandboxKey(scope.sandboxId);
    expect(await db()`select 1 from app.demo_sandboxes where id = ${key}`).toHaveLength(0);
    expect(await db()`select 1 from app.intakes where sandbox_id = ${key}`).toHaveLength(0);
  });

  test("a write that waits for the sandbox lock past its expiry saves nothing", async () => {
    const r = repos();
    const scope = newScope();
    await r.intakes.add(scope, record(salon.slug));
    const key = sandboxKey(scope.sandboxId);
    const before = (await r.intakes.list(scope)).length;

    const holder = connectTestDb({ max: 1 });
    let waiting: Promise<unknown> = Promise.resolve();
    try {
      await holder.begin(async (tx) => {
        await tx`select 1 from app.demo_sandboxes where id = ${key} for update`;
        // The sandbox expires 300 ms from now, while the write below is waiting for this lock.
        await tx`update app.demo_sandboxes set expires_at = clock_timestamp() + interval '300 milliseconds' where id = ${key}`;
        waiting = r.intakes.add(scope, record(salon.slug)).then(
          () => "saved",
          (err: unknown) => err
        );
        await new Promise((resolve) => setTimeout(resolve, 900));
      });
    } finally {
      await holder.end({ timeout: 5 });
    }
    expect(await waiting).toMatchObject({ status: 409, code: "session_expired" });
    const [{ n }] = await db()<{ n: number }[]>`
      select count(*)::int as n from app.intakes where sandbox_id = ${key}
    `;
    expect(n).toBe(before);
  });

  test("updatePolicy answers with what it saved", async () => {
    const r = repos();
    const scope = newScope();
    const saved = await r.salons.updatePolicy(scope, { seniorSurcharge: 31.5, cancellationHours: 12 });
    expect(saved.seniorSurcharge).toBe(31.5);
    expect(saved.cancellationHours).toBe(12);
    expect(saved).toEqual(await r.salons.get(scope));
  });
});
