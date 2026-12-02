import { describe, expect, test } from "vitest";
import { AGREEMENT_VERSION } from "@/shared/agreement";
import { createMemoryRepos } from "@/server/repos/memory";
import { createSalonService, roundPolicy } from "@/server/services/salon";
import {
  SALON_POLICY_FIELDS,
  SalonPolicyUpdateSchema,
  type SalonPolicyUpdate,
} from "@/shared/schemas/salon";
import { createFakeAi, fakeSession } from "../../helpers/fake-ai";
import { TEST_SALON } from "../../helpers/fixtures";

describe("salon service", () => {
  test("rounds money to cents and hours/percentages to whole numbers before storing", async () => {
    const repos = createMemoryRepos({ salon: TEST_SALON });
    const service = createSalonService({ repos, ai: createFakeAi() });
    const { salon } = await service.updatePolicy(fakeSession("a"), {
      dematRatePer15Min: 20.005,
      cancellationHours: 24.6,
      seniorSurcharge: 10.123,
      noShowFeePercent: 49.5,
    });
    expect(salon).toMatchObject({
      dematRatePer15Min: 20.01,
      cancellationHours: 25,
      seniorSurcharge: 10.12,
      noShowFeePercent: 50,
    });
    expect(await repos.salons.get({ sandboxId: "a" })).toEqual(salon);
    expect(await repos.salons.get({ sandboxId: "b" })).toEqual(TEST_SALON);
  });

  test("fields left out stay out", () => {
    expect(roundPolicy({ name: "New name" })).toEqual({ name: "New name" });
  });

  test("server-owned fields are never passed on", async () => {
    const repos = createMemoryRepos({ salon: TEST_SALON });
    const service = createSalonService({ repos, ai: createFakeAi() });
    const smuggled = { ...TEST_SALON, slug: "evil", currency: "USD", cancellationHours: 12 };
    expect(roundPolicy(smuggled as SalonPolicyUpdate)).toEqual({
      name: TEST_SALON.name,
      city: TEST_SALON.city,
      dematRatePer15Min: TEST_SALON.dematRatePer15Min,
      cancellationHours: 12,
      noShowFeePercent: TEST_SALON.noShowFeePercent,
      seniorSurcharge: TEST_SALON.seniorSurcharge,
      threeStrikeMattingRule: TEST_SALON.threeStrikeMattingRule,
    });
    const { salon } = await service.updatePolicy(fakeSession("a"), smuggled as SalonPolicyUpdate);
    expect(salon.slug).toBe(TEST_SALON.slug);
    expect(salon.currency).toBe("CAD");
  });

  test("SALON_POLICY_FIELDS matches the request schema", () => {
    expect([...SALON_POLICY_FIELDS].sort()).toEqual(Object.keys(SalonPolicyUpdateSchema.shape).sort());
  });

  test("get returns the scope's salon and the port's active provider", async () => {
    const repos = createMemoryRepos({ salon: TEST_SALON });
    const service = createSalonService({ repos, ai: createFakeAi({ provider: "anthropic" }) });
    const log: string[] = [];
    expect(await service.get(fakeSession(null, log))).toEqual({
      salon: TEST_SALON,
      activeProvider: "anthropic",
      agreementVersion: AGREEMENT_VERSION,
    });
    expect(log).toEqual(["session.read"]);
  });
});
