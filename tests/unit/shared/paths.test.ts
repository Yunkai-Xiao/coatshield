import { expect, test } from "vitest";
import { API_BASE, apiPaths } from "@/shared/api/paths";

test("the API lives under /api/v1", () => {
  expect(API_BASE).toBe("/api/v1");
  expect(apiPaths.intakes).toBe("/api/v1/intakes");
  expect(apiPaths.intake("cs-101")).toBe("/api/v1/intakes/cs-101");
  expect(apiPaths.salon).toBe("/api/v1/salon");
  expect(apiPaths.analyzeCoat).toBe("/api/v1/analyze-coat");
  expect(apiPaths.verifyVaccine).toBe("/api/v1/verify-vaccine");
  expect(apiPaths.detectBreed).toBe("/api/v1/detect-breed");
  expect(apiPaths.health).toBe("/api/v1/health");
  expect(apiPaths.me).toBe("/api/v1/me");
  expect(apiPaths.authEmail).toBe("/api/v1/auth/email");
  expect(apiPaths.authConfirm).toBe("/api/v1/auth/confirm");
  expect(apiPaths.authPassword).toBe("/api/v1/auth/password");
  expect(apiPaths.authLogout).toBe("/api/v1/auth/logout");
});

test("ids are encoded", () => {
  expect(apiPaths.intake("a/b")).toBe("/api/v1/intakes/a%2Fb");
});
