// Route-level characterisation of /api/intakes and /api/intakes/[id] (replaces the Phase 0
// curl script, except what only real HTTP shows: Set-Cookie text, rewrites, X-Robots-Tag).
import { describe, expect, test } from "vitest";
import { newDemoSid } from "@/server/demo-sid";
import type { IntakeRecord } from "@/lib/types";
import { setRequestHeaders } from "../helpers/fake-next-headers";
import { BIG_IMAGE_BODY, validIntakeBody } from "../helpers/fixtures";
import { call, jsonRequest, newVisitor, streamRequest, type FakeVisitor } from "../helpers/visitor";
import { intakeById, intakes, salon } from "./routes";

const SEEDS = ["cs-101:pending", "cs-102:approved", "cs-103:quiet_slot"];

async function list(visitor: FakeVisitor | null): Promise<IntakeRecord[]> {
  const res = await call(visitor, () => intakes.GET());
  expect(res.status).toBe(200);
  return ((await res.json()) as { intakes: IntakeRecord[] }).intakes;
}

async function listIds(visitor: FakeVisitor | null): Promise<string[]> {
  return (await list(visitor)).map((i) => `${i.id}:${i.status}`);
}

async function create(visitor: FakeVisitor, body: unknown = validIntakeBody()) {
  return call(visitor, () => intakes.POST(jsonRequest("POST", "/api/intakes", body)));
}

async function createId(visitor: FakeVisitor): Promise<string> {
  const res = await create(visitor);
  expect(res.status).toBe(201);
  return ((await res.json()) as { intake: { id: string } }).intake.id;
}

const params = (id: string) => ({ params: Promise.resolve({ id }) });

function patch(visitor: FakeVisitor | null, id: string, body: unknown, headers?: Record<string, string>) {
  return call(visitor, () =>
    intakeById.PATCH(jsonRequest("PATCH", `/api/intakes/${id}`, body, headers), params(id))
  );
}

function remove(visitor: FakeVisitor | null, id: string) {
  return call(visitor, () =>
    intakeById.DELETE(new Request(`http://test.local/api/intakes/${id}`, { method: "DELETE" }), params(id))
  );
}

async function expectError(res: Response, status: number) {
  expect(res.status).toBe(status);
  const body = await res.json();
  expect(body).toHaveProperty("error");
  expect(body).toHaveProperty("code");
  return body as { error: string; code: string };
}

describe("intakes API", () => {
  test("1. anonymous GET: seeds only, not cacheable, no cookie", async () => {
    const anon = newVisitor();
    const res = await call(anon, () => intakes.GET());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const body = (await res.json()) as { intakes: IntakeRecord[] };
    expect(body.intakes.map((i) => `${i.id}:${i.status}`)).toEqual(SEEDS);
    expect(anon.setCalls).toEqual([]);
  });

  test("2. POST returns only id/status/createdAt and sets one session cookie", async () => {
    const a = newVisitor();
    const res = await create(a);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(Object.keys(body)).toEqual(["intake"]);
    expect(Object.keys(body.intake).sort()).toEqual(["createdAt", "id", "status"]);
    expect(body.intake.id).toMatch(/^cs-[a-z0-9]{10}$/);
    expect(body.intake.status).toBe("call_needed");
    expect(Number.isNaN(Date.parse(body.intake.createdAt))).toBe(false);

    expect(a.setCalls).toHaveLength(1);
    expect(a.setCalls[0].name).toBe("cs_demo_sid");
    expect(a.setCalls[0].options).toEqual({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 86400,
      secure: false,
    });
  });

  test("2b. behind https the cookie is Secure", async () => {
    const v = newVisitor();
    setRequestHeaders({ "x-forwarded-proto": "https" });
    const res = await call(v, () =>
      salon.PUT(jsonRequest("PUT", "/api/salon", { cancellationHours: 24 }))
    );
    expect(res.status).toBe(200);
    expect(v.setCalls).toHaveLength(1);
    expect(v.setCalls[0].options).toMatchObject({ secure: true });
  });

  test("3. isolation between visitors", async () => {
    const a = newVisitor();
    const b = newVisitor();
    const aid = await createId(a);

    const viewA = await listIds(a);
    expect(viewA).toHaveLength(4);
    expect(viewA[0]).toBe(`${aid}:call_needed`);
    expect(await listIds(b)).toEqual(SEEDS);
    expect(await listIds(null)).toEqual(SEEDS);

    expect((await patch(a, "cs-101", { status: "approved" })).status).toBe(200);
    expect((await remove(b, "cs-102")).status).toBe(200);

    const afterA = await listIds(a);
    expect(afterA).toContain("cs-101:approved");
    expect(afterA).toContain("cs-102:approved");
    const afterB = await listIds(b);
    expect(afterB).toContain("cs-101:pending");
    expect(afterB.some((x) => x.startsWith("cs-102:"))).toBe(false);
    expect(await listIds(null)).toEqual(SEEDS);

    const unknownPatch = await expectError(await patch(b, "cs-zzzz", { status: "approved" }), 404);
    expect(await expectError(await patch(b, aid, { status: "approved" }), 404)).toEqual(unknownPatch);
    const unknownDelete = await expectError(await remove(b, "cs-zzzz"), 404);
    expect(await expectError(await remove(b, aid), 404)).toEqual(unknownDelete);

    const anon = newVisitor();
    await expectError(await remove(anon, aid), 404);
    expect(anon.setCalls).toEqual([]);

    await expectError(await patch(a, "NOT-AN-ID", { status: "approved" }), 404);
    expect((await listIds(a))[0]).toBe(`${aid}:call_needed`);
  });

  test("4. server-owned fields are recomputed, not taken from the request", async () => {
    const a = newVisitor();
    const aid = await createId(a);
    const record = (await list(a)).find((i) => i.id === aid)!;
    expect(record.assessment.mattingRisk).toBe("high");
    expect(record.assessment.estimatedPriceMinCAD).toBe(185);
    expect(record.vaccine.status).toBe("expiring_soon");
    expect(record.vaccine.providerUsed).toBe("demo");
    expect(record.salonSlug).toBe("kumo-atelier");
    expect(record.waiver.signedAt).toBe(record.createdAt);
    expect(record).not.toHaveProperty("internalGroomerNote");
  });

  test("6. validation and caps", async () => {
    const a = newVisitor();
    await expectError(await patch(a, "cs-101", { status: "hacked" }), 400);
    await expectError(await patch(a, "cs-101", { ownerName: "x" }), 400);
    await expectError(
      await patch(a, "cs-101", { status: "approved" }, { "content-type": "text/plain" }),
      415
    );
    expect((await expectError(await create(a, BIG_IMAGE_BODY), 413)).code).toBe("payload_too_large");
    const streamed = await call(a, () =>
      intakes.POST(streamRequest("POST", "/api/intakes", JSON.stringify(BIG_IMAGE_BODY)))
    );
    await expectError(streamed, 413);
    await expectError(await create(a, { ...validIntakeBody(), petBreed: "Dragon" }), 400);
    expect(a.setCalls).toEqual([]);
  });

  test("7. an expired or forged session is no session", async () => {
    const old = newDemoSid(Date.now() - 25 * 60 * 60 * 1000);
    const expired = newVisitor();
    expired.jar.set("cs_demo_sid", old);
    expect(await listIds(expired)).toEqual(SEEDS);

    const res = await create(expired);
    expect(res.status).toBe(201);
    expect(expired.setCalls).toHaveLength(1);
    expect(expired.setCalls[0].value).not.toBe(old);

    const forged = newVisitor();
    forged.jar.set("cs_demo_sid", "__proto__");
    expect(await listIds(forged)).toEqual(SEEDS);
  });

  test("8. four submits from one visitor leave 3 own cards plus the seeds", async () => {
    const d = newVisitor();
    for (let n = 0; n < 4; n++) await createId(d);
    expect(await list(d)).toHaveLength(6);
  });

  test("half of a surrogate pair in a nested field is a 400 naming the field", async () => {
    const v = newVisitor();
    const temperament = { ...(validIntakeBody().temperament as object), medicalNotes: "Paw \uD83D" };
    const body = await expectError(await create(v, validIntakeBody({ temperament })), 400);
    expect(body.code).toBe("invalid_body");
    expect((body as { issues?: { path: string }[] }).issues?.map((i) => i.path)).toContain(
      "temperament.medicalNotes"
    );
    expect(v.setCalls).toEqual([]);
  });
});
