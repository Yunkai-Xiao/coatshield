// The browser suite's data directory (tests/e2e/data-dir.ts): always fresh, never taken from the
// environment, and deleted only if it is exactly the directory the run created.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createRunDataDir, OWNER_MARKER } from "../e2e/data-dir";

const leftovers: string[] = [];

afterEach(() => {
  vi.unstubAllEnvs();
  for (const dir of leftovers.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

function existingDirWithData(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "coatshield-existing-"));
  leftovers.push(dir);
  fs.writeFileSync(path.join(dir, "fixture.json"), '{"keep":true}');
  return dir;
}

describe("e2e run data directory", () => {
  test("is a new directory, owned by this run, and removed by remove()", () => {
    const run = createRunDataDir();
    leftovers.push(run.dir);
    expect(path.basename(run.dir)).toMatch(/^coatshield-e2e-/);
    expect(fs.readdirSync(run.dir)).toEqual([OWNER_MARKER]);
    fs.writeFileSync(path.join(run.dir, "coatshield-store-v3.json"), "{}");
    expect(run.remove()).toBe(true);
    expect(fs.existsSync(run.dir)).toBe(false);
  });

  test("a directory passed through the environment is never used or touched", () => {
    const existing = existingDirWithData();
    vi.stubEnv("COATSHIELD_E2E_DATA_DIR", existing);
    vi.stubEnv("COATSHIELD_DATA_DIR", existing);
    const run = createRunDataDir();
    leftovers.push(run.dir);
    expect(run.dir).not.toBe(existing);
    expect(run.remove()).toBe(true);
    expect(fs.readdirSync(existing)).toEqual(["fixture.json"]);
  });

  test("an empty environment value changes nothing either", () => {
    vi.stubEnv("COATSHIELD_E2E_DATA_DIR", "");
    const run = createRunDataDir();
    leftovers.push(run.dir);
    expect(path.isAbsolute(run.dir)).toBe(true);
    expect(run.dir.startsWith(os.tmpdir())).toBe(true);
    expect(run.remove()).toBe(true);
  });

  test("remove() leaves the directory alone if the ownership marker changed", () => {
    const run = createRunDataDir();
    leftovers.push(run.dir);
    fs.writeFileSync(path.join(run.dir, OWNER_MARKER), "someone else");
    expect(run.remove()).toBe(false);
    expect(fs.existsSync(run.dir)).toBe(true);
  });
});
