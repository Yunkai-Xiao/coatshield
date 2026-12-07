// The real route handlers on Postgres (DATABASE_URL pointed at the test database, which global
// setup migrated and seeded with the demo salon). Same visitor-facing behaviour as the JSON
// store, plus what the JSON store lacks on a serverless host: a second instance sees the same cards.
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import type { IntakeRecord, SalonConfig } from "@/lib/types";
import { DEMO_SALON_ID } from "@/server/demo/seed-data";
import { sandboxKey } from "@/server/repos/postgres/mapping";
import type { IntakeDTO } from "@/shared/api/dto";
import { validIntakeBody } from "../helpers/fixtures";
import { jsonRequest, newVisitor, type FakeVisitor } from "../helpers/visitor";
import { describeDb } from "./helpers";
import { connectTestDb, TEST_DB_URL } from "./env";

type RouteModules = typeof import("../api/routes");
type VisitorModule = typeof import("../helpers/visitor");
/** One "server instance": the route modules plus the cookie stand-in from the same module graph. */
type Routes = RouteModules & { call: VisitorModule["call"] };

const SEEDS = ["cs-101:pending", "cs-102:approved", "cs-103:quiet_slot"];
const params = (id: string) => ({ params: Promise.resolve({ id }) });

// After vi.resetModules() the routes get a fresh next/headers stand-in, so the call() helper must
// come from the same fresh module graph (a FakeVisitor is a plain jar, shared by reference).
async function loadRoutes(): Promise<Routes> {
  vi.resetModules();
  const routes = await import("../api/routes");
  const { call } = await import("../helpers/visitor");
  return { ...routes, call };
}

describeDb("API on Postgres", () => {
  let routes: Routes;

  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", TEST_DB_URL);
    routes = await loadRoutes();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await globalThis.__coatshieldSql?.end({ timeout: 5 });
    globalThis.__coatshieldSql = undefined;
  });

  async function list(visitor: FakeVisitor | null, r: Routes = routes): Promise<string[]> {
    const res = await r.call(visitor, () => r.intakes.GET());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { intakes: IntakeRecord[] };
    return body.intakes.map((i) => `${i.id}:${i.status}`);
  }

  async function getSalon(visitor: FakeVisitor | null): Promise<SalonConfig> {
    const res = await routes.call(visitor, () => routes.salon.GET());
    expect(res.status).toBe(200);
    return ((await res.json()) as { salon: SalonConfig }).salon;
  }

  const patch = (visitor: FakeVisitor, id: string, body: unknown) =>
    routes.call(visitor, () =>
      routes.intakeById.PATCH(jsonRequest("PATCH", `/api/v1/intakes/${id}`, body), params(id))
    );

  const remove = (visitor: FakeVisitor, id: string) =>
    routes.call(visitor, () =>
      routes.intakeById.DELETE(
        new Request(`http://test.local/api/v1/intakes/${id}`, { method: "DELETE" }),
        params(id)
      )
    );

  const a = newVisitor();
  const b = newVisitor();
  let aCard = "";

  test("1. the health check reports Postgres", async () => {
    const res = await routes.call(null, () => routes.health.GET());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, store: "postgres" });
  });

  test("2. an anonymous visitor sees the three sample cards and gets no cookie", async () => {
    const anon = newVisitor();
    expect(await list(anon)).toEqual(SEEDS);
    expect(anon.setCalls).toEqual([]);
  });

  test("3. a submitted card is visible to its visitor only", async () => {
    const res = await routes.call(a, () =>
      routes.intakes.POST(jsonRequest("POST", "/api/v1/intakes", validIntakeBody()))
    );
    expect(res.status).toBe(201);
    aCard = ((await res.json()) as { intake: { id: string } }).intake.id;
    const listA = await list(a);
    expect(listA).toHaveLength(4);
    expect(listA[0]).toBe(`${aCard}:call_needed`);
    expect(await list(b)).toEqual(SEEDS);
    expect(await list(null)).toEqual(SEEDS);
  });

  test("4. changes to sample cards stay with their visitor", async () => {
    expect((await patch(a, "cs-101", { status: "approved" })).status).toBe(200);
    expect((await remove(a, "cs-102")).status).toBe(200);
    expect(await list(a)).toEqual([`${aCard}:call_needed`, "cs-101:approved", "cs-103:quiet_slot"]);
    expect(await list(b)).toEqual(SEEDS);
  });

  test("5. salon policy is per visitor; the slug is the salon's", async () => {
    const res = await routes.call(a, () =>
      routes.salon.PUT(jsonRequest("PUT", "/api/v1/salon", { dematRatePer15Min: 33 }))
    );
    expect(res.status).toBe(200);
    const salonA = await getSalon(a);
    const salonB = await getSalon(b);
    expect(salonA.dematRatePer15Min).toBe(33);
    expect(salonB.dematRatePer15Min).toBe(20);
    expect(salonA.slug).toBe("kumo-atelier");
    expect(salonB.slug).toBe("kumo-atelier");
  });

  test("6. another visitor cannot touch the card", async () => {
    expect((await patch(b, aCard, { status: "approved" })).status).toBe(404);
  });

  test("7. a second server instance sees the same cards", async () => {
    const second = await loadRoutes();
    expect(second).not.toBe(routes);
    expect(await list(a, second)).toHaveLength(3);
    expect((await list(a, second))[0]).toBe(`${aCard}:call_needed`);
  });

  test("8. half of a surrogate pair is the same 400 as on the JSON store, not a 500", async () => {
    const temperament = { ...(validIntakeBody().temperament as object), medicalNotes: "Paw \uD83D" };
    const res = await routes.call(b, () =>
      routes.intakes.POST(jsonRequest("POST", "/api/v1/intakes", validIntakeBody({ temperament })))
    );
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string; issues?: { path: string }[] };
    expect(body.code).toBe("invalid_body");
    expect(body.issues?.map((i) => i.path)).toContain("temperament.medicalNotes");
  });

  test("D9 verify, then submit: body vaccine values are ignored; a server row with a past date is stored as expired", async () => {
    const v = newVisitor();
    const verified = await routes.call(v, () =>
      routes.verifyVaccine.POST(jsonRequest("POST", "/api/v1/verify-vaccine", {}))
    );
    expect(verified.status).toBe(200);
    const { vaccine, verification } = (await verified.json()) as {
      vaccine: { rabiesExpiry: string; confidence: number };
      verification: { id: string };
    };
    const tampered = {
      status: "verified",
      clinicName: "Liar Clinic",
      rabiesExpiry: "2099-01-01",
      dhppExpiry: "2099-01-01",
      bordetellaExpiry: "2099-01-01",
      confidence: 1,
    };
    const post = (extra: Record<string, unknown>) =>
      routes.call(v, () =>
        routes.intakes.POST(jsonRequest("POST", "/api/v1/intakes", validIntakeBody({ vaccine: tampered, ...extra })))
      );
    const first = await post({ vaccineVerificationId: verification.id });
    expect(first.status).toBe(201);
    const firstId = ((await first.json()) as { intake: { id: string } }).intake.id;

    // A verification row whose stored dates have passed (written by SQL, as if read long ago).
    const pastId = "vv-" + "ab".repeat(16);
    const sql = connectTestDb({ max: 1 });
    try {
      await sql`
        insert into app.vaccine_verifications (id, salon_id, sandbox_id, result, issued_at, expires_at)
        values (
          ${pastId}, ${DEMO_SALON_ID}, ${sandboxKey(v.jar.get("cs_demo_sid")!)},
          ${sql.json({
            clinicName: "Old Clinic",
            rabiesExpiry: "2020-01-01",
            dhppExpiry: "2030-01-01",
            bordetellaExpiry: "2030-01-01",
            confidence: 0.7,
            providerUsed: "demo",
          })},
          now(), now() + interval '1 hour'
        )
      `;
    } finally {
      await sql.end({ timeout: 5 });
    }
    const second = await post({ vaccineVerificationId: pastId });
    expect(second.status).toBe(201);
    const secondId = ((await second.json()) as { intake: { id: string } }).intake.id;

    const res = await routes.call(v, () => routes.intakes.GET());
    const cards = ((await res.json()) as { intakes: IntakeDTO[] }).intakes;
    const a1 = cards.find((c) => c.id === firstId)!;
    expect(a1.vaccine.rabiesExpiry).toBe(vaccine.rabiesExpiry);
    expect(a1.vaccine.confidence).toBe(vaccine.confidence);
    expect(a1.waiver.agreementCheck).toBe("ok");
    const a2 = cards.find((c) => c.id === secondId)!;
    expect(a2.vaccine.status).toBe("expired");
    expect(a2.vaccine.rabiesExpiry).toBe("2020-01-01");
    expect(a2.vaccine.clinicName).toBe("Old Clinic");

    // Single use, also through the routes.
    const again = await post({ vaccineVerificationId: verification.id });
    expect(again.status).toBe(409);
  });
});
