// Row mapping for the Postgres repos, without a database (tests/db covers the real round trip).
import { describe, expect, test } from "vitest";
import type { IntakeRecord } from "@/lib/types";
import { DEMO_SALON, DEMO_SEED_INTAKES } from "@/server/demo/seed-data";
import {
  INTAKE_DATA_COLUMNS,
  intakeToRow,
  rowToIntake,
  rowToSalon,
  salonToRow,
  sandboxKey,
  type IntakeDataRow,
} from "@/server/repos/postgres/mapping";
import { makeIntakeRecord, makeSealedIntakeRecord, TEST_SALON } from "../../helpers/fixtures";

/** What the driver hands back: jsonb parsed afresh, timestamptz as a new Date. */
function fakeRowFrom(row: IntakeDataRow): IntakeDataRow {
  return {
    ...(JSON.parse(JSON.stringify(row)) as IntakeDataRow),
    created_at: new Date(row.created_at.getTime()),
  };
}

const roundTrip = (r: IntakeRecord) => rowToIntake(fakeRowFrom(intakeToRow(r)), r.salonSlug);

describe("intake mapping", () => {
  test("a record round-trips exactly", () => {
    const record = makeIntakeRecord();
    expect(roundTrip(record)).toEqual(record);
    const withNote = makeIntakeRecord({ internalGroomerNote: "Quiet room" });
    expect(roundTrip(withNote)).toEqual(withNote);
  });

  test("U26 a sealed record round-trips exactly; an old-shaped one gains no keys", () => {
    const sealed = makeSealedIntakeRecord({ waiver: { ...makeIntakeRecord().waiver, signatureMethod: "typed", signatureDataUrl: "" } });
    expect(roundTrip(sealed)).toEqual(sealed);
    const old = makeIntakeRecord();
    const back = roundTrip(old);
    expect(Object.keys(back.waiver).sort()).toEqual(Object.keys(old.waiver).sort());
    expect(Object.keys(back.vaccine).sort()).toEqual(Object.keys(old.vaccine).sort());
  });

  test("every seed round-trips, with createdAt in UTC form", () => {
    expect(DEMO_SEED_INTAKES).toHaveLength(3);
    for (const seed of DEMO_SEED_INTAKES) {
      expect(roundTrip(seed)).toEqual({ ...seed, createdAt: new Date(seed.createdAt).toISOString() });
    }
  });

  test("a record without internalGroomerNote has no such key", () => {
    const row = intakeToRow(makeIntakeRecord());
    expect(row.internal_groomer_note).toBeNull();
    expect(Object.keys(rowToIntake(row, "x"))).not.toContain("internalGroomerNote");
  });

  test("the row has exactly the data columns, and no scope or slug", () => {
    const row = intakeToRow(makeIntakeRecord());
    expect(Object.keys(row).sort()).toEqual([...INTAKE_DATA_COLUMNS].sort());
    for (const key of ["salon_id", "sandbox_id", "source", "salonSlug", "salon_slug", "id"]) {
      expect(row).not.toHaveProperty(key);
    }
  });

  test("payload_bytes counts UTF-8 bytes of the whole record", () => {
    const record = makeIntakeRecord({ ownerName: "李小龙" });
    expect(intakeToRow(record).payload_bytes).toBe(Buffer.byteLength(JSON.stringify(record), "utf8"));
    expect(intakeToRow(record).payload_bytes).toBeGreaterThan(JSON.stringify(record).length);
  });

  test("the record's field order is kept", () => {
    const record = makeIntakeRecord({ internalGroomerNote: "n" });
    expect(Object.keys(roundTrip(record))).toEqual(Object.keys(record));
  });
});

describe("salon mapping", () => {
  test("numeric columns come back as numbers", () => {
    const row = { ...salonToRow(DEMO_SALON), demat_rate_per_15_min: "20.00", senior_surcharge: "25.50" };
    const salon = rowToSalon(row);
    expect(salon.dematRatePer15Min).toBe(20);
    expect(salon.seniorSurcharge).toBe(25.5);
    expect(typeof salon.dematRatePer15Min).toBe("number");
  });

  test("round-trips and copies languages", () => {
    const row = salonToRow(TEST_SALON);
    const salon = rowToSalon(row);
    expect(salon).toEqual(TEST_SALON);
    salon.languages.push("en");
    expect(row.languages).toHaveLength(4);
    expect(TEST_SALON.languages).toHaveLength(4);
  });
});

describe("sandboxKey", () => {
  test("is 64 hex characters and differs per sid", () => {
    const a = sandboxKey("00000000-0000-4000-8000-000000000000.abcdefgh");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(sandboxKey("00000000-0000-4000-8000-000000000001.abcdefgh")).not.toBe(a);
    expect(sandboxKey("00000000-0000-4000-8000-000000000000.abcdefgh")).toBe(a);
  });
});
