import { expect, test } from "vitest";
import { safeNextPath } from "@/shared/auth/next-path";

test.each([
  ["/dashboard", "/dashboard"],
  ["/dashboard?selected=cs-1", "/dashboard?selected=cs-1"],
  ["/dashboard/settings", "/dashboard/settings"],
  ["/dashboard?selected=cs-1#frag", "/dashboard?selected=cs-1"],
])("keeps %s", (input, expected) => {
  expect(safeNextPath(input)).toBe(expected);
});

test.each([
  undefined,
  null,
  42,
  "",
  "/",
  "/demo",
  "/login",
  "//evil.test",
  "//evil.test/dashboard",
  "/\\evil.test",
  "/dashboard\\evil",
  "https://evil.test/dashboard",
  "/dashboard/../demo",
  "/dashboard/%2e%2e/demo",
  "/dashboardx",
  "/dashboard" + "a".repeat(300),
  "/dashboard\n",
  "/dashboard\t",
  "javascript:alert(1)",
  "/dashboard//evil.test",
  "/dashboard?q=" + "é".repeat(100), // under 200 as typed, over 200 once percent-encoded
])("refuses %j", (input) => {
  expect(safeNextPath(input)).toBe("/dashboard");
});
