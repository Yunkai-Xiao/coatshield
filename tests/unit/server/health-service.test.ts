import { expect, test } from "vitest";
import { HttpError } from "@/server/errors";
import { createHealthService } from "@/server/services/health";

test("ok when the store answers", async () => {
  const service = createHealthService({ store: "postgres", ping: async () => true });
  expect(await service.check()).toEqual({ ok: true, store: "postgres" });
});

test("503 service_unavailable when it does not", async () => {
  const service = createHealthService({ store: "postgres", ping: async () => false });
  const err = await service.check().catch((e: unknown) => e);
  expect(err).toBeInstanceOf(HttpError);
  expect(err).toMatchObject({ status: 503, code: "service_unavailable" });
});
