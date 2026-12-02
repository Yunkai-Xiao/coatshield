// What only real HTTP can show: the Set-Cookie header text, the /api rewrites, response headers
// from next.config.ts and a chunked upload. Route behaviour itself is covered by Vitest.
import { expect, test } from "@playwright/test";
import { apiPaths } from "../../src/shared/api/paths";
import { BODY_LIMITS } from "../../src/shared/schemas/common";
import { parseDemoSid } from "../../src/server/demo-sid";
import { postChunked } from "./helpers";

const COAT = {
  breed: "Goldendoodle",
  weightLbs: 38,
  ageYears: 3,
  weeksSinceLastGroom: 10,
  brushFrequency: "rarely",
};

test("runs in demo mode", async ({ request }) => {
  const res = await request.get(apiPaths.salon);
  expect(res.status()).toBe(200);
  // With a live provider the suite stops here instead of sending anything to it.
  expect((await res.json()).activeProvider).toBe("demo");
});

test("the first write sets the demo cookie, reads set none", async ({ request }) => {
  for (const path of [apiPaths.intakes, apiPaths.salon]) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    expect(res.headers()["set-cookie"]).toBeUndefined();
  }

  const res = await request.patch(apiPaths.intake("cs-101"), { data: { status: "approved" } });
  expect(res.status()).toBe(200);
  const cookies = res.headersArray().filter((h) => h.name.toLowerCase() === "set-cookie");
  expect(cookies).toHaveLength(1);
  // Complete attributes, not substrings: "Path=/api" or "Max-Age=864000" must fail.
  const [nameValue, ...rest] = cookies[0].value.split(";").map((part) => part.trim());
  // The value is checked with the server's own parser (UUID + "." + base-36 issue time).
  expect(nameValue.startsWith("cs_demo_sid=")).toBe(true);
  const sid = nameValue.slice("cs_demo_sid=".length);
  expect(parseDemoSid(sid, Date.now())?.sid).toBe(sid);
  const attributes = new Map(
    rest.map((part) => {
      const eq = part.indexOf("=");
      return eq === -1
        ? [part.toLowerCase(), ""]
        : [part.slice(0, eq).trim().toLowerCase(), part.slice(eq + 1).trim()];
    })
  );
  expect(attributes.get("path")).toBe("/");
  expect(attributes.get("max-age")).toBe("86400");
  expect(attributes.get("httponly")).toBe("");
  expect(attributes.get("samesite")?.toLowerCase()).toBe("lax");
  expect(attributes.has("secure")).toBe(false);
  expect([...attributes.keys()].sort()).toEqual(["expires", "httponly", "max-age", "path", "samesite"]);
  expect(res.headers()["cache-control"]).toBe("private, no-store");
});

// No redirects followed: a legacy client must get the answer itself, not a 308 to /api/v1.
const NO_REDIRECTS = { maxRedirects: 0 };

test("the six legacy /api paths answer like /api/v1", async ({ request }) => {
  const [legacyList, v1List] = await Promise.all([
    request.get("/api/intakes", NO_REDIRECTS),
    request.get("/api/v1/intakes", NO_REDIRECTS),
  ]);
  expect([legacyList.status(), v1List.status()]).toEqual([200, 200]);
  const legacyBody = await legacyList.json();
  expect(legacyBody).toEqual(await v1List.json());
  expect(legacyBody.intakes.map((i: { id: string }) => i.id)).toEqual(["cs-101", "cs-102", "cs-103"]);

  const [legacySalon, v1Salon] = await Promise.all([
    request.get("/api/salon", NO_REDIRECTS),
    request.get("/api/v1/salon", NO_REDIRECTS),
  ]);
  expect([legacySalon.status(), v1Salon.status()]).toEqual([200, 200]);
  expect(await legacySalon.json()).toEqual(await v1Salon.json());

  for (const path of ["/api/analyze-coat", "/api/v1/analyze-coat"]) {
    const res = await request.post(path, { data: COAT, ...NO_REDIRECTS });
    expect(res.status()).toBe(200);
    const { assessment } = await res.json();
    expect(assessment.mattingRisk).toBe("high");
    expect(assessment.estimatedPriceMinCAD).toBe(185);
  }

  for (const path of ["/api/verify-vaccine", "/api/v1/verify-vaccine"]) {
    const res = await request.post(path, { data: {}, ...NO_REDIRECTS });
    expect(res.status()).toBe(200);
    const verified = await res.json();
    expect(verified.vaccine.providerUsed).toBe("demo");
    // F1: the check is stored server-side; the id is what an intake references.
    expect(verified.verification.id).toMatch(/^vv-[0-9a-f]{32}$/);
  }

  for (const path of ["/api/detect-breed", "/api/v1/detect-breed"]) {
    const res = await request.post(path, { data: {}, ...NO_REDIRECTS });
    expect(res.status()).toBe(400);
    expect((await res.json()).code).toBe("invalid_body");
  }

  const patched = await request.patch("/api/intakes/cs-101", {
    data: { status: "approved" },
    ...NO_REDIRECTS,
  });
  expect(patched.status()).toBe(200);
  expect((await patched.json()).intake.status).toBe("approved");
  // The alias and the v1 path share one sandbox (the cookie the PATCH just set).
  const after = await (await request.get("/api/v1/intakes", NO_REDIRECTS)).json();
  expect(after.intakes.find((i: { id: string }) => i.id === "cs-101").status).toBe("approved");

  const missing = await request.delete("/api/intakes/cs-zzzz", NO_REDIRECTS);
  expect(missing.status()).toBe(404);
  expect((await missing.json()).code).toBe("not_found");
});

test("private routes send X-Robots-Tag", async ({ request }) => {
  for (const path of ["/api/v1/salon", "/api/salon", "/demo", "/intake/kumo-atelier"]) {
    const res = await request.get(path);
    expect(res.headers()["x-robots-tag"], path).toBe("noindex, nofollow");
  }
  const home = await request.get("/");
  expect(home.headers()["x-robots-tag"]).toBeUndefined();
});

test("a chunked body over the cap is refused", async () => {
  const head = JSON.stringify(COAT).slice(0, -1) + ',"imageDataUrl":"data:image/jpeg;base64,';
  const tail = '"}';
  const body = (bytes: number) => {
    const text = head + "A".repeat(bytes - head.length - tail.length) + tail;
    expect(Buffer.byteLength(text)).toBe(bytes);
    return text;
  };

  // Exactly the limit: read in full, then rejected by the schema (the image field is too long).
  const atLimit = await postChunked(apiPaths.analyzeCoat, body(BODY_LIMITS.analyzeCoat));
  expect(atLimit.hadContentLength).toBe(false);
  expect(atLimit.status).toBe(400);
  expect((atLimit.json as { code: string }).code).toBe("invalid_body");

  // One byte over: refused by the streaming size cap.
  const over = await postChunked(apiPaths.analyzeCoat, body(BODY_LIMITS.analyzeCoat + 1));
  expect(over.status).toBe(413);
  expect((over.json as { code: string }).code).toBe("payload_too_large");
});
