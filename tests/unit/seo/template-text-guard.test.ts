import { expect, test, vi } from "vitest";

// A generator that lost a clause: the template pages must fail the build, not publish the wrong text.
vi.mock("@/lib/waiver-template", () => ({
  generateSalonWaiverDocument: () =>
    ["Title", "1. First\nBody one", "2. Second\nBody two", "3. Third\nBody three"].join("\n\n"),
}));

test("clause() throws when the generator's structure changes", async () => {
  const { clause } = await import("@/lib/seo/template-text");
  expect(() => clause("en", "matting")).toThrow(/structure changed/);
});
