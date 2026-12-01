// The test harness itself: overlapping calls must keep separate cookie jars, like real requests.
import { cookies, headers } from "next/headers";
import { describe, expect, test } from "vitest";
import { intakes } from "../../api/routes";
import { setRequestHeaders } from "../../helpers/fake-next-headers";
import { validIntakeBody } from "../../helpers/fixtures";
import { call, jsonRequest, newVisitor } from "../../helpers/visitor";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("fake next/headers", () => {
  test("overlapping calls each write only to their own jar", async () => {
    const a = newVisitor();
    const b = newVisitor();
    await Promise.all([
      call(a, async () => {
        await delay(20); // B starts and finishes its write while A is waiting
        (await cookies()).set("who", "a");
      }),
      call(b, async () => {
        await delay(5);
        (await cookies()).set("who", "b");
      }),
    ]);
    expect(a.setCalls.map((c) => c.value)).toEqual(["a"]);
    expect(b.setCalls.map((c) => c.value)).toEqual(["b"]);
    expect(a.jar.get("who")).toBe("a");
    expect(b.jar.get("who")).toBe("b");
  });

  test("overlapping intake submissions get one session cookie each", async () => {
    const a = newVisitor();
    const b = newVisitor();
    const [resA, resB] = await Promise.all([
      call(a, () => intakes.POST(jsonRequest("POST", "/api/v1/intakes", validIntakeBody()))),
      call(b, () => intakes.POST(jsonRequest("POST", "/api/v1/intakes", validIntakeBody()))),
    ]);
    expect([resA.status, resB.status]).toEqual([201, 201]);
    expect(a.setCalls).toHaveLength(1);
    expect(b.setCalls).toHaveLength(1);
    expect(a.setCalls[0].value).not.toBe(b.setCalls[0].value);
  });

  test("request headers set before a call are seen inside it", async () => {
    setRequestHeaders({ "x-forwarded-proto": "https" });
    const proto = await call(null, async () => (await headers()).get("x-forwarded-proto"));
    expect(proto).toBe("https");
  });
});
