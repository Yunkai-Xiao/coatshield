// Every route enforces its own byte cap (BODY_LIMITS), not just "some" cap: a body of exactly the
// limit is read (and then validated), one byte more is 413, with or without Content-Length.
import { describe, expect, test } from "vitest";
import { BODY_LIMITS } from "@/shared/schemas";
import { call, newVisitor, streamRequest } from "../helpers/visitor";
import { analyzeCoat, detectBreed, intakeById, intakes, salon, verifyVaccine } from "./routes";

/** ASCII JSON of exactly `bytes` bytes: {"pad":"AAA…"}. */
function paddedBody(bytes: number): string {
  const prefix = '{"pad":"';
  const suffix = '"}';
  const body = prefix + "A".repeat(bytes - prefix.length - suffix.length) + suffix;
  expect(new TextEncoder().encode(body).byteLength).toBe(bytes);
  return body;
}

function declaredRequest(method: string, path: string, body: string): Request {
  return new Request("http://test.local" + path, {
    method,
    headers: { "content-type": "application/json", "content-length": String(body.length) },
    body,
  });
}

type Send = (request: Request) => Promise<Response>;
const params = { params: Promise.resolve({ id: "cs-101" }) };

const ROUTES: [string, string, string, number, Send][] = [
  ["POST", "/api/v1/intakes", "intakeCreate", BODY_LIMITS.intakeCreate, (r) => intakes.POST(r)],
  ["PATCH", "/api/v1/intakes/cs-101", "intakePatch", BODY_LIMITS.intakePatch, (r) => intakeById.PATCH(r, params)],
  ["PUT", "/api/v1/salon", "salonUpdate", BODY_LIMITS.salonUpdate, (r) => salon.PUT(r)],
  ["POST", "/api/v1/analyze-coat", "analyzeCoat", BODY_LIMITS.analyzeCoat, (r) => analyzeCoat.POST(r)],
  ["POST", "/api/v1/verify-vaccine", "verifyVaccine", BODY_LIMITS.verifyVaccine, (r) => verifyVaccine.POST(r)],
  ["POST", "/api/v1/detect-breed", "detectBreed", BODY_LIMITS.detectBreed, (r) => detectBreed.POST(r)],
];

test("the limits are the documented ones", () => {
  expect(BODY_LIMITS).toEqual({
    intakeCreate: 1_200_000,
    analyzeCoat: 750_000,
    verifyVaccine: 950_000,
    detectBreed: 320_000,
    intakePatch: 2_048,
    salonUpdate: 4_096,
    auth: 2_048,
  });
});

describe.each(ROUTES)("%s %s (%s = %i bytes)", (method, path, _name, limit, send) => {
  const run = (request: Request) => call(newVisitor(), () => send(request));

  test("exactly the limit is read and validated, not refused", async () => {
    const res = await run(declaredRequest(method, path, paddedBody(limit)));
    expect(res.status).not.toBe(413);
    expect([200, 400]).toContain(res.status);
  });

  test("exactly the limit, streamed without Content-Length, is not refused", async () => {
    const res = await run(streamRequest(method, path, paddedBody(limit)));
    expect(res.status).not.toBe(413);
  });

  test("one byte over with Content-Length is 413", async () => {
    const res = await run(declaredRequest(method, path, paddedBody(limit + 1)));
    expect(res.status).toBe(413);
    expect((await res.json()).code).toBe("payload_too_large");
  });

  test("one byte over, streamed without Content-Length, is 413", async () => {
    const req = streamRequest(method, path, paddedBody(limit + 1));
    expect(req.headers.get("content-length")).toBeNull();
    const res = await run(req);
    expect(res.status).toBe(413);
  });
});
