import { describe, expect, test } from "vitest";
import type { SalonConfig } from "@/lib/types";
import { AGREEMENT_VERSION } from "@/shared/agreement";
import { call, jsonRequest, newVisitor, type FakeVisitor } from "../helpers/visitor";
import { analyzeCoat, salon } from "./routes";

async function getSalon(visitor: FakeVisitor | null) {
  const res = await call(visitor, () => salon.GET());
  expect(res.status).toBe(200);
  return (await res.json()) as { salon: SalonConfig; activeProvider: string };
}

function putSalon(visitor: FakeVisitor, body: unknown) {
  return call(visitor, () => salon.PUT(jsonRequest("PUT", "/api/salon", body)));
}

const COAT = {
  breed: "Goldendoodle",
  weightLbs: 38,
  ageYears: 3,
  weeksSinceLastGroom: 10,
  brushFrequency: "rarely",
};

async function priceMax(visitor: FakeVisitor) {
  const res = await call(visitor, () =>
    analyzeCoat.POST(jsonRequest("POST", "/api/analyze-coat", COAT))
  );
  expect(res.status).toBe(200);
  return ((await res.json()) as { assessment: { estimatedPriceMaxCAD: number } }).assessment
    .estimatedPriceMaxCAD;
}

describe("salon API", () => {
  test("5. policy overrides are per visitor and slug is server-owned", async () => {
    const a = newVisitor();
    const b = newVisitor();
    const res = await putSalon(a, { dematRatePer15Min: 99, slug: "evil" });
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const body = await res.json();
    expect(body.salon.dematRatePer15Min).toBe(99);
    expect(body.salon.slug).toBe("kumo-atelier");
    expect(body.activeProvider).toBe("demo");

    expect((await getSalon(a)).salon.dematRatePer15Min).toBe(99);
    expect((await getSalon(b)).salon.dematRatePer15Min).toBe(20);
    expect((await getSalon(null)).salon.dematRatePer15Min).toBe(20);

    expect(await priceMax(a)).toBe(507);
    expect(await priceMax(b)).toBe(270);
  });

  test("policy values are rounded before they are stored", async () => {
    const a = newVisitor();
    const res = await putSalon(a, { dematRatePer15Min: 20.005, cancellationHours: 24.6 });
    expect(res.status).toBe(200);
    const { salon: stored } = await getSalon(a);
    expect(stored.dematRatePer15Min).toBe(20.01);
    expect(stored.cancellationHours).toBe(25);
  });

  test("6. validation", async () => {
    const a = newVisitor();
    for (const [body, code] of [
      [{ dematRatePer15Min: -5 }, "invalid_body"],
      ["{bad", "invalid_json"],
      [{}, "invalid_body"],
    ] as const) {
      const res = await putSalon(a, body);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.code).toBe(code);
      expect(json).toHaveProperty("error");
    }
    expect(a.setCalls).toEqual([]);
    expect((await getSalon(a)).salon.dematRatePer15Min).toBe(20);
  });

  test("A8 GET and PUT return agreementVersion", async () => {
    const v = newVisitor();
    const got = await (await call(v, () => salon.GET())).json();
    expect(got.agreementVersion).toBe(AGREEMENT_VERSION);
    const put = await (await call(v, () => salon.PUT(jsonRequest("PUT", "/api/salon", { cancellationHours: 24 })))).json();
    expect(put.agreementVersion).toBe(AGREEMENT_VERSION);
  });
});
