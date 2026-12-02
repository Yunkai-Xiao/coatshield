import { describe, expect, test } from "vitest";
import { BIG_IMAGE_BODY, SMALL_JPEG } from "../helpers/fixtures";
import { call, jsonRequest, newVisitor, streamRequest } from "../helpers/visitor";
import { analyzeCoat, detectBreed, verifyVaccine } from "./routes";

const post = (handler: { POST: (r: Request) => Promise<Response> }, path: string, body: unknown) =>
  call(newVisitor(), () => handler.POST(jsonRequest("POST", path, body)));

async function expectError(res: Response, status: number) {
  expect(res.status).toBe(status);
  const body = await res.json();
  expect(body).toHaveProperty("error");
  expect(body).toHaveProperty("code");
}

describe("AI routes (demo mode)", () => {
  test("9. A6 verify-vaccine returns the labelled sample with a verification id and sets one cookie", async () => {
    const visitor = newVisitor();
    const res = await call(visitor, () => verifyVaccine.POST(jsonRequest("POST", "/api/verify-vaccine", {})));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const { vaccine, verification } = await res.json();
    expect(vaccine.providerUsed).toBe("demo");
    expect(vaccine.clinicName).toContain("Vancouver Westside");
    expect(typeof vaccine.verifiedAt).toBe("string");
    expect(vaccine).not.toHaveProperty("verificationId");
    expect(verification.id).toMatch(/^vv-[0-9a-f]{32}$/);
    expect(Date.parse(verification.expiresAt) - Date.parse(vaccine.verifiedAt)).toBe(2 * 60 * 60 * 1000);
    expect(visitor.setCalls).toHaveLength(1);
    expect(visitor.setCalls[0].name).toBe("cs_demo_sid");
  });

  test("9. detect-breed in demo mode finds no pet; bad input is a 400", async () => {
    const res = await post(detectBreed, "/api/detect-breed", { imageDataUrl: SMALL_JPEG });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ providerUsed: "demo", petFound: false });
    await expectError(await post(detectBreed, "/api/detect-breed", {}), 400);
  });

  test("analyze-coat validates its input", async () => {
    await expectError(await post(analyzeCoat, "/api/analyze-coat", { breed: "Dragon" }), 400);
  });

  test("6. bodies over the cap are 413 on every image route", async () => {
    for (const [handler, path] of [
      [analyzeCoat, "/api/analyze-coat"],
      [detectBreed, "/api/detect-breed"],
      [verifyVaccine, "/api/verify-vaccine"],
    ] as const) {
      await expectError(await post(handler, path, BIG_IMAGE_BODY), 413);
    }
    const streamed = await call(newVisitor(), () =>
      analyzeCoat.POST(streamRequest("POST", "/api/analyze-coat", JSON.stringify(BIG_IMAGE_BODY)))
    );
    await expectError(streamed, 413);
  });

  test("415 for a non-JSON content type", async () => {
    const res = await call(newVisitor(), () =>
      verifyVaccine.POST(
        jsonRequest("POST", "/api/verify-vaccine", "{}", { "content-type": "text/plain" })
      )
    );
    await expectError(res, 415);
  });
});
