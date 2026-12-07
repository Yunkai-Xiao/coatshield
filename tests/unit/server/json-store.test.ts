import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  addIntake,
  deleteIntake,
  findVaccineVerification,
  getSalonConfig,
  issueVaccineVerification,
  isKnownIntakeId,
  listIntakes,
  updateIntake,
  updateSalonPolicy,
} from "@/server/repos/json/store";
import { newDemoSid } from "@/server/demo-sid";
import { makeIntakeRecord } from "../../helpers/fixtures";

const SEED_IDS = ["cs-101", "cs-102", "cs-103"];
const dataDir = () => process.env.COATSHIELD_DATA_DIR as string;
const storeFile = () => path.join(dataDir(), "coatshield-store-v3.json");

const sid = () => newDemoSid(Date.now());
const ids = (s: string | null) => listIntakes(s).map((i) => i.id);

let counter = 0;
function ownRecord(overrides = {}) {
  counter += 1;
  return makeIntakeRecord({
    id: `cs-own${String(counter).padStart(6, "0")}`,
    createdAt: new Date(Date.now() + counter).toISOString(),
    ...overrides,
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe("json store", () => {
  test("no session sees the three seeds and the default salon", () => {
    expect(ids(null)).toEqual(SEED_IDS);
    const salon = getSalonConfig(null);
    expect(salon.slug).toBe("kumo-atelier");
    expect(salon.dematRatePer15Min).toBe(20);
  });

  test("an intake added by A is listed first for A only", () => {
    const a = sid();
    const b = sid();
    const record = ownRecord();
    addIntake(a, record);
    expect(ids(a)).toEqual([record.id, ...SEED_IDS]);
    expect(ids(b)).toEqual(SEED_IDS);
    expect(ids(null)).toEqual(SEED_IDS);
    expect(isKnownIntakeId(a, record.id)).toBe(true);
    expect(isKnownIntakeId(b, record.id)).toBe(false);
  });

  test("seed patches and deletions stay in the visitor's sandbox", () => {
    const a = sid();
    const b = sid();
    expect(updateIntake(a, "cs-101", { status: "approved" })?.status).toBe("approved");
    expect(deleteIntake(b, "cs-102")).toBe(true);

    const viewA = listIntakes(a);
    expect(viewA.find((i) => i.id === "cs-101")?.status).toBe("approved");
    expect(viewA.some((i) => i.id === "cs-102")).toBe(true);

    const viewB = listIntakes(b);
    expect(viewB.find((i) => i.id === "cs-101")?.status).toBe("pending");
    expect(viewB.some((i) => i.id === "cs-102")).toBe(false);

    expect(listIntakes(null).find((i) => i.id === "cs-101")?.status).toBe("pending");
  });

  test("update and delete on an unknown id or another sandbox's intake fail", () => {
    const a = sid();
    const b = sid();
    const record = ownRecord();
    addIntake(a, record);
    expect(updateIntake(a, "cs-zzzz", { status: "approved" })).toBeNull();
    expect(deleteIntake(a, "cs-zzzz")).toBe(false);
    expect(updateIntake(b, record.id, { status: "approved" })).toBeNull();
    expect(deleteIntake(b, record.id)).toBe(false);
    expect(listIntakes(a).find((i) => i.id === record.id)?.status).toBe("pending");
  });

  test("a fourth own intake evicts the oldest", () => {
    const a = sid();
    const records = [ownRecord(), ownRecord(), ownRecord(), ownRecord()];
    for (const r of records) addIntake(a, r);
    const view = ids(a);
    expect(view).toHaveLength(6);
    expect(view).not.toContain(records[0].id);
    for (const r of records.slice(1)) expect(view).toContain(r.id);
  });

  test("salon policy overrides are per sandbox", () => {
    const a = sid();
    const b = sid();
    expect(updateSalonPolicy(a, { dematRatePer15Min: 99 }).dematRatePer15Min).toBe(99);
    expect(getSalonConfig(a).dematRatePer15Min).toBe(99);
    expect(getSalonConfig(b).dematRatePer15Min).toBe(20);
    expect(getSalonConfig(null).dematRatePer15Min).toBe(20);
    expect(getSalonConfig(a).slug).toBe("kumo-atelier");
  });

  test("a sandbox issued 25 hours ago is gone on the next call", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = Date.parse("2026-12-01T12:00:00Z");
    vi.setSystemTime(t0);
    const a = sid();
    addIntake(a, ownRecord());
    expect(ids(a)).toHaveLength(4);

    vi.setSystemTime(t0 + 25 * 60 * 60 * 1000);
    expect(ids(a)).toEqual(SEED_IDS);
    const stored = JSON.parse(fs.readFileSync(storeFile(), "utf-8"));
    expect(Object.keys(stored.sandboxes)).not.toContain(a);
  });

  test("with 200 sandboxes, a 201st evicts the least recently updated one, never the writer", () => {
    const now = Date.now();
    const sandboxes: Record<string, unknown> = {};
    const existing: string[] = [];
    for (let n = 0; n < 200; n++) {
      const id = newDemoSid(now);
      existing.push(id);
      sandboxes[id] = {
        issuedAt: now,
        // existing[0] is the least recently updated
        updatedAt: now - 1_000_000 + n,
        salon: {},
        intakes: [],
        seedPatches: {},
      };
    }
    fs.mkdirSync(dataDir(), { recursive: true });
    fs.writeFileSync(storeFile(), JSON.stringify({ version: 3, sandboxes }));

    const writer = sid();
    updateSalonPolicy(writer, { cancellationHours: 24 });

    const stored = JSON.parse(fs.readFileSync(storeFile(), "utf-8"));
    const keys = Object.keys(stored.sandboxes);
    expect(keys).toHaveLength(200);
    expect(keys).toContain(writer);
    expect(keys).not.toContain(existing[0]);
    expect(keys).toContain(existing[1]);
    expect(getSalonConfig(writer).cancellationHours).toBe(24);
  });

  test("over 16,000,000 bytes, the least recently updated other sandbox is evicted, never the writer", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const t0 = Date.parse("2026-12-01T12:00:00Z");
    // ~3 MB of ASCII per record (schema-irrelevant: the store does not validate).
    const big = () => ownRecord({ coatPhotoUrl: "A".repeat(3_000_000) });
    const [a, b, writer] = [sid(), sid(), sid()];

    vi.setSystemTime(t0);
    addIntake(a, big());
    addIntake(a, big()); // a: ~6 MB, least recently updated
    vi.setSystemTime(t0 + 1_000);
    addIntake(b, big());
    addIntake(b, big()); // b: ~6 MB
    vi.setSystemTime(t0 + 2_000);
    addIntake(writer, big()); // ~15 MB in total: still under the cap
    expect(Object.keys(JSON.parse(fs.readFileSync(storeFile(), "utf-8")).sandboxes)).toHaveLength(3);

    addIntake(writer, big()); // ~18 MB: over the cap
    const stored = JSON.parse(fs.readFileSync(storeFile(), "utf-8"));
    expect(Object.keys(stored.sandboxes).sort()).toEqual([b, writer].sort());
    expect(fs.statSync(storeFile()).size).toBeLessThanOrEqual(16_000_000);
    expect(ids(writer)).toHaveLength(5);
    expect(ids(a)).toEqual(SEED_IDS);
  });

  test("after a failed write, acknowledged data is served from memory and saved by the next write", () => {
    const a = sid();
    const first = ownRecord();
    addIntake(a, first); // written to disk

    const spy = vi.spyOn(fs, "writeFileSync").mockImplementationOnce(() => {
      throw new Error("EROFS: read-only file system");
    });
    const second = ownRecord();
    addIntake(a, second); // acknowledged, but the write fails
    expect(spy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fs.readFileSync(storeFile(), "utf-8")).sandboxes[a].intakes).toHaveLength(1);

    // The next read must not fall back to the older file.
    expect(ids(a)).toEqual([second.id, first.id, ...SEED_IDS]);

    const third = ownRecord();
    addIntake(a, third); // this write succeeds and carries everything acknowledged so far
    spy.mockRestore();
    const onDisk = JSON.parse(fs.readFileSync(storeFile(), "utf-8")).sandboxes[a].intakes;
    expect(onDisk.map((r: { id: string }) => r.id)).toEqual([third.id, second.id, first.id]);

    // A fresh process (no in-memory copy) reads the same from disk.
    globalThis.__coatshieldStore = undefined;
    globalThis.__coatshieldWriteFailed = undefined;
    expect(ids(a)).toEqual([third.id, second.id, first.id, ...SEED_IDS]);
  });

  test("a leftover v2 store file is deleted on first load", () => {
    const legacy = path.join(dataDir(), "coatshield-store-v2.json");
    fs.writeFileSync(legacy, JSON.stringify({ intakes: [] }));
    listIntakes(null);
    expect(fs.existsSync(legacy)).toBe(false);
  });

  test("the store file never contains seed data", () => {
    const a = sid();
    updateIntake(a, "cs-101", { status: "approved", internalGroomerNote: "Note" });
    deleteIntake(a, "cs-102");
    addIntake(a, ownRecord());
    const raw = fs.readFileSync(storeFile(), "utf-8");
    expect(raw).not.toContain("Claire Henderson");
    expect(listIntakes(a).find((i) => i.id === "cs-101")?.ownerName).toBe("Claire Henderson");
  });

  test("U28 a sandbox written before verifications existed still loads and accepts one", () => {
    const a = sid();
    const old = ownRecord();
    // A v3 file as written before F1: no vaccineVerifications key, an intake without the new fields.
    const now = Date.now();
    fs.writeFileSync(
      storeFile(),
      JSON.stringify({
        version: 3,
        sandboxes: { [a]: { issuedAt: now, updatedAt: now, salon: {}, intakes: [old], seedPatches: {} } },
      })
    );
    expect(listIntakes(a).find((i) => i.id === old.id)).toEqual(old);
    const v = {
      id: "vv-" + "c".repeat(32),
      issuedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 60_000).toISOString(),
      result: {
        clinicName: "Clinic",
        rabiesExpiry: "2030-01-01",
        dhppExpiry: "2030-01-01",
        bordetellaExpiry: "2030-01-01",
        confidence: 0.9,
        providerUsed: "demo" as const,
      },
    };
    issueVaccineVerification(a, v);
    expect(findVaccineVerification(a, v.id, new Date(now))).toEqual(v);
    expect(listIntakes(a).find((i) => i.id === old.id)).toEqual(old);
  });

  test("a verification issued with a caller clock hours behind this host is kept", () => {
    const a = sid();
    const issued = Date.parse("2026-12-01T18:00:00.000Z");
    const v = {
      id: "vv-" + "e".repeat(32),
      issuedAt: new Date(issued).toISOString(),
      expiresAt: new Date(issued + 2 * 60 * 60 * 1000).toISOString(),
      result: {
        clinicName: "Clinic",
        rabiesExpiry: "2030-01-01",
        dhppExpiry: "2030-01-01",
        bordetellaExpiry: "2030-01-01",
        confidence: 0.9,
        providerUsed: "demo" as const,
      },
    };
    issueVaccineVerification(a, v);
    expect(findVaccineVerification(a, v.id, new Date(issued + 60_000))).toEqual(v);
  });

  test("a used verification is dropped from the file; a refused add writes nothing", () => {
    const a = sid();
    const now = Date.now();
    const v = {
      id: "vv-" + "d".repeat(32),
      issuedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 60_000).toISOString(),
      result: {
        clinicName: "Clinic",
        rabiesExpiry: "2030-01-01",
        dhppExpiry: "2030-01-01",
        bordetellaExpiry: "2030-01-01",
        confidence: 0.9,
        providerUsed: "demo" as const,
      },
    };
    issueVaccineVerification(a, v);
    addIntake(a, ownRecord(), { verificationId: v.id, now: new Date(now) });
    expect(fs.readFileSync(storeFile(), "utf-8")).not.toContain(v.id);
    const before = fs.readFileSync(storeFile(), "utf-8");
    expect(() => addIntake(a, ownRecord(), { verificationId: v.id, now: new Date(now) })).toThrow(
      expect.objectContaining({ status: 409 })
    );
    expect(fs.readFileSync(storeFile(), "utf-8")).toBe(before);
  });
});

describe("json store on Cloudflare Workers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  test("keeps everything in memory and never calls fs", async () => {
    vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
    vi.resetModules();
    const forbidden = ["readFileSync", "writeFileSync", "mkdirSync", "renameSync", "rmSync"] as const;
    const spies = forbidden.map((name) =>
      vi.spyOn(fs, name).mockImplementation(() => {
        throw new Error(`fs.${name} called on Workers`);
      })
    );
    const store = await import("@/server/repos/json/store");
    const a = sid();
    const record = ownRecord();
    store.addIntake(a, record);
    expect(store.listIntakes(a).map((i) => i.id)).toContain(record.id);
    expect(store.updateSalonPolicy(a, { cancellationHours: 36 }).cancellationHours).toBe(36);
    expect(store.getSalonConfig(a).cancellationHours).toBe(36);
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});
