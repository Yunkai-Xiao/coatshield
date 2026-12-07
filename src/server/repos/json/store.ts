// Demo storage, sandboxed per visitor.
//
// The default salon and the seed cards are constants and are never written to disk.
// The store file holds only per-visitor sandboxes (keyed by the `cs_demo_sid` cookie):
// each visitor's own intakes, their salon-policy overrides, and their patches to seed
// cards. A visitor's view = seed (with their patches) + their own intakes, so nothing a
// visitor does is visible to anyone else.
//
// Not guaranteed (acceptable for a demo; with DATABASE_URL set, Postgres replaces this store):
// on Node the file is ./data/coatshield-store-v3.json (COATSHIELD_DATA_DIR in tests); if it cannot
// be written, the copy in memory is used until a write succeeds.
// On Cloudflare Workers there is no durable filesystem: the store lives in the isolate's memory
// only (the demo fallback without DATABASE_URL; production uses Postgres) and never calls fs.
import "server-only";
import fs from "fs";
import path from "path";
import { IntakeRecord, IntakeStatus, SalonConfig } from "@/lib/types";
import { DEMO_TTL_MS, parseDemoSid } from "@/server/demo-sid";
import { serverEnv } from "@/server/config/env";
import {
  MAX_INTAKES_PER_SANDBOX,
  MAX_SANDBOXES,
  MAX_VERIFICATIONS_PER_SANDBOX,
} from "@/server/demo/limits";
import { vaccineVerificationUnavailable } from "@/server/errors";
import { DEMO_SALON as DEFAULT_SALON, DEMO_SEED_INTAKES as SEED_INTAKES } from "@/server/demo/seed-data";
import { pickPolicyFields, type SalonPolicyUpdate } from "@/shared/schemas/salon";
import type { VaccineVerification } from "../types";

interface SeedPatch {
  status?: IntakeStatus;
  internalGroomerNote?: string;
  deleted?: true;
}

interface Sandbox {
  issuedAt: number;
  updatedAt: number;
  salon: SalonPolicyUpdate;
  intakes: IntakeRecord[];
  seedPatches: Record<string, SeedPatch>;
  /** Server-issued vaccine verifications, newest first. Absent in files written before F1. */
  vaccineVerifications?: StoredVerification[];
}

type StoredVerification = VaccineVerification & { consumedBy?: string };

interface StoreData {
  version: 3;
  sandboxes: Record<string, Sandbox>;
}

const FS_AVAILABLE = !serverEnv.isCloudflare();
const DATA_DIR = serverEnv.dataDirOverride() || path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "coatshield-store-v3.json");
// The pre-sandbox store held every visitor's submissions in one shared file.
const LEGACY_STORE_FILE = path.join(DATA_DIR, "coatshield-store-v2.json");

// The per-sandbox and sandbox-count caps are in @/server/demo/limits.
const STORE_MAX_BYTES = 16_000_000;

// Held on globalThis so every route bundle in this process shares one copy
// (the fallback when the filesystem is read-only).
declare global {
  var __coatshieldStore: StoreData | undefined;
  var __coatshieldLegacyRemoved: boolean | undefined;
  // Set once a write fails: from then on the in-memory copy is newer than the file.
  var __coatshieldWriteFailed: boolean | undefined;
}

function emptyStore(): StoreData {
  return { version: 3, sandboxes: {} };
}

function isStoreData(value: unknown): value is StoreData {
  if (!value || typeof value !== "object") return false;
  const v = value as { version?: unknown; sandboxes?: unknown };
  return (
    v.version === 3 &&
    typeof v.sandboxes === "object" &&
    v.sandboxes !== null &&
    !Array.isArray(v.sandboxes)
  );
}

function removeLegacyStore(): void {
  if (globalThis.__coatshieldLegacyRemoved) return;
  globalThis.__coatshieldLegacyRemoved = true;
  if (!FS_AVAILABLE) return;
  try {
    fs.rmSync(LEGACY_STORE_FILE, { force: true });
  } catch {
    // Read-only filesystem: nothing to remove.
  }
}

function writeFile(data: StoreData, serialized = JSON.stringify(data)): void {
  if (!FS_AVAILABLE) {
    // Memory only: the globalThis copy is authoritative.
    globalThis.__coatshieldWriteFailed = true;
    return;
  }
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${STORE_FILE}.tmp`;
    fs.writeFileSync(tmp, serialized, "utf-8");
    fs.renameSync(tmp, STORE_FILE);
    globalThis.__coatshieldWriteFailed = false;
  } catch {
    // Read-only or failing filesystem: the globalThis copy is authoritative until a write succeeds.
    globalThis.__coatshieldWriteFailed = true;
  }
}

/** Loads the store and drops sandboxes whose 24-hour life is over. */
function load(): StoreData {
  removeLegacyStore();
  let data: StoreData;
  if (!FS_AVAILABLE) {
    data = globalThis.__coatshieldStore ?? emptyStore();
  } else if (globalThis.__coatshieldWriteFailed && globalThis.__coatshieldStore) {
    // The file is older than what this process already acknowledged to visitors.
    data = globalThis.__coatshieldStore;
  } else {
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(STORE_FILE, "utf-8"));
      data = isStoreData(parsed) ? parsed : emptyStore();
    } catch {
      data = globalThis.__coatshieldStore ?? emptyStore();
    }
  }

  const now = Date.now();
  let expired = false;
  for (const [sid, sandbox] of Object.entries(data.sandboxes)) {
    if (sandbox.issuedAt + DEMO_TTL_MS <= now) {
      delete data.sandboxes[sid];
      expired = true;
    }
  }
  globalThis.__coatshieldStore = data;
  if (expired) writeFile(data);
  return data;
}

/** Evicts the least recently updated other sandboxes when over the bounds, then persists. */
function save(data: StoreData, currentSid: string): void {
  // Size is measured in UTF-8 bytes (zh/ja/ko text is up to 3 bytes per character).
  let serialized = JSON.stringify(data);
  while (
    Object.keys(data.sandboxes).length > MAX_SANDBOXES ||
    Buffer.byteLength(serialized, "utf8") > STORE_MAX_BYTES
  ) {
    let oldest: string | null = null;
    for (const [sid, sandbox] of Object.entries(data.sandboxes)) {
      if (sid === currentSid) continue;
      if (oldest === null || sandbox.updatedAt < data.sandboxes[oldest].updatedAt) oldest = sid;
    }
    if (oldest === null) break;
    delete data.sandboxes[oldest];
    serialized = JSON.stringify(data);
  }

  globalThis.__coatshieldStore = data;
  writeFile(data, serialized);
}

function getSandbox(data: StoreData, sid: string | null): Sandbox | undefined {
  return sid ? data.sandboxes[sid] : undefined;
}

function createSandbox(data: StoreData, sid: string): Sandbox {
  const existing = data.sandboxes[sid];
  if (existing) return existing;
  const now = Date.now();
  const sandbox: Sandbox = {
    issuedAt: parseDemoSid(sid, now)?.issuedAt ?? now,
    updatedAt: now,
    salon: {},
    intakes: [],
    seedPatches: {},
  };
  data.sandboxes[sid] = sandbox;
  return sandbox;
}

function definedOnly<T extends object>(patch: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(patch).filter(([, value]) => value !== undefined)
  ) as Partial<T>;
}

function viewIntakes(sandbox: Sandbox | undefined): IntakeRecord[] {
  const seeds = SEED_INTAKES.filter((seed) => !sandbox?.seedPatches[seed.id]?.deleted).map(
    (seed) => {
      const patch = sandbox?.seedPatches[seed.id];
      if (!patch) return { ...seed };
      const { status, internalGroomerNote } = patch;
      return { ...seed, ...definedOnly({ status, internalGroomerNote }) };
    }
  );
  const own = (sandbox?.intakes ?? []).map((intake) => ({ ...intake }));
  return [...seeds, ...own].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/** The default salon plus this visitor's own policy overrides. */
export function getSalonConfig(sid: string | null): SalonConfig {
  const sandbox = getSandbox(load(), sid);
  return { ...DEFAULT_SALON, ...pickPolicyFields(sandbox?.salon ?? {}) };
}

/** Stores policy overrides in this visitor's sandbox only (rounding is the salon service's job). */
export function updateSalonPolicy(sid: string, patch: SalonPolicyUpdate): SalonConfig {
  const data = load();
  const sandbox = createSandbox(data, sid);
  sandbox.salon = { ...sandbox.salon, ...pickPolicyFields(patch) };
  sandbox.updatedAt = Date.now();
  save(data, sid);
  return { ...DEFAULT_SALON, ...pickPolicyFields(sandbox.salon) };
}

/** Seed cards (with this visitor's patches, minus their deletions) plus their own intakes. */
export function listIntakes(sid: string | null): IntakeRecord[] {
  return viewIntakes(getSandbox(load(), sid));
}

export function isKnownIntakeId(sid: string | null, id: string): boolean {
  return listIntakes(sid).some((intake) => intake.id === id);
}

function usableVerification(
  sandbox: Sandbox | undefined,
  id: string,
  now: Date
): StoredVerification | null {
  const v = (sandbox?.vaccineVerifications ?? []).find((x) => x.id === id);
  return v && !v.consumedBy && Date.parse(v.expiresAt) > now.getTime() ? v : null;
}

/** Drops used and expired verifications and keeps the newest few. */
function pruneVerifications(sandbox: Sandbox, now: Date): void {
  if (!sandbox.vaccineVerifications) return;
  sandbox.vaccineVerifications = sandbox.vaccineVerifications
    .filter((v) => !v.consumedBy && Date.parse(v.expiresAt) > now.getTime())
    .slice(0, MAX_VERIFICATIONS_PER_SANDBOX);
}

export function issueVaccineVerification(sid: string, verification: VaccineVerification): void {
  const data = load();
  const sandbox = createSandbox(data, sid);
  sandbox.vaccineVerifications = [verification, ...(sandbox.vaccineVerifications ?? [])];
  // Pruned against the check's own issue time: the caller's clock, not this host's.
  pruneVerifications(sandbox, new Date(verification.issuedAt));
  sandbox.updatedAt = Date.now();
  save(data, sid);
}

export function findVaccineVerification(
  sid: string | null,
  id: string,
  now: Date
): VaccineVerification | null {
  const v = usableVerification(getSandbox(load(), sid), id, now);
  if (!v) return null;
  return { id: v.id, issuedAt: v.issuedAt, expiresAt: v.expiresAt, result: v.result };
}

/**
 * With `consumeVerificationId`, the verification is checked and marked used in the same
 * load → save pass that stores the record; when it cannot be used, nothing is saved.
 */
export function addIntake(
  sid: string,
  record: IntakeRecord,
  consume?: { verificationId: string; now: Date }
): IntakeRecord {
  const data = load();
  if (consume) {
    const v = usableVerification(getSandbox(data, sid), consume.verificationId, consume.now);
    if (!v) throw vaccineVerificationUnavailable();
    v.consumedBy = record.id;
  }
  const sandbox = createSandbox(data, sid);
  pruneVerifications(sandbox, consume?.now ?? new Date());
  sandbox.intakes = [record, ...sandbox.intakes].slice(0, MAX_INTAKES_PER_SANDBOX);
  sandbox.updatedAt = Date.now();
  save(data, sid);
  return record;
}

export function updateIntake(
  sid: string,
  id: string,
  patch: { status?: IntakeStatus; internalGroomerNote?: string }
): IntakeRecord | null {
  const data = load();
  const changes = definedOnly({ status: patch.status, internalGroomerNote: patch.internalGroomerNote });
  const existing = getSandbox(data, sid);

  const ownIndex = existing?.intakes.findIndex((intake) => intake.id === id) ?? -1;
  const isVisibleSeed =
    SEED_INTAKES.some((seed) => seed.id === id) && !existing?.seedPatches[id]?.deleted;
  if (ownIndex === -1 && !isVisibleSeed) return null;

  const sandbox = createSandbox(data, sid);
  if (ownIndex !== -1) {
    sandbox.intakes[ownIndex] = { ...sandbox.intakes[ownIndex], ...changes };
  } else {
    sandbox.seedPatches[id] = { ...sandbox.seedPatches[id], ...changes };
  }
  sandbox.updatedAt = Date.now();
  save(data, sid);
  return viewIntakes(sandbox).find((intake) => intake.id === id) ?? null;
}

export function deleteIntake(sid: string, id: string): boolean {
  const data = load();
  const existing = getSandbox(data, sid);

  const ownIndex = existing?.intakes.findIndex((intake) => intake.id === id) ?? -1;
  const isVisibleSeed =
    SEED_INTAKES.some((seed) => seed.id === id) && !existing?.seedPatches[id]?.deleted;
  if (ownIndex === -1 && !isVisibleSeed) return false;

  const sandbox = createSandbox(data, sid);
  if (ownIndex !== -1) {
    sandbox.intakes.splice(ownIndex, 1);
  } else {
    sandbox.seedPatches[id] = { deleted: true };
  }
  sandbox.updatedAt = Date.now();
  save(data, sid);
  return true;
}
