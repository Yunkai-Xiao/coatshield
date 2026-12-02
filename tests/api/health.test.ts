import { expect, test } from "vitest";
import { call } from "../helpers/visitor";
import { health } from "./routes";

test("without DATABASE_URL the health check reports the JSON store", async () => {
  const res = await call(null, () => health.GET());
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("private, no-store");
  expect(await res.json()).toEqual({ ok: true, store: "json" });
});
