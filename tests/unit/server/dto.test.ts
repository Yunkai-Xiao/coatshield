import { describe, expect, test } from "vitest";
import type { IntakeRecord } from "@/lib/types";
import { toIntakeCreatedDTO, toIntakeDTO, toSalonDTO } from "@/server/dto";
import { listIntakes, getSalonConfig } from "@/server/repos/json/store";
import { makeIntakeRecord, TEST_SALON } from "../../helpers/fixtures";

describe("toIntakeDTO", () => {
  test("is today's shape: deep-equal and byte-identical JSON for every seed", () => {
    for (const seed of listIntakes(null)) {
      expect(toIntakeDTO(seed)).toEqual(seed);
      expect(JSON.stringify(toIntakeDTO(seed))).toBe(JSON.stringify(seed));
    }
  });

  test("with and without internalGroomerNote", () => {
    const without = makeIntakeRecord();
    expect(toIntakeDTO(without)).toEqual(without);
    expect(toIntakeDTO(without)).not.toHaveProperty("internalGroomerNote");
    const withNote = makeIntakeRecord({ internalGroomerNote: "Quiet room" });
    expect(toIntakeDTO(withNote)).toEqual(withNote);
    expect(JSON.stringify(toIntakeDTO(withNote))).toBe(JSON.stringify(withNote));
  });

  test("drops properties that are not part of the DTO", () => {
    const record = {
      ...makeIntakeRecord(),
      storagePath: "x",
      assessment: { ...makeIntakeRecord().assessment, rawModelOutput: "y" },
    } as unknown as IntakeRecord;
    const dto = toIntakeDTO(record);
    expect(dto).not.toHaveProperty("storagePath");
    expect(dto.assessment).not.toHaveProperty("rawModelOutput");
    expect(dto).toEqual(makeIntakeRecord());
  });
});

describe("toIntakeCreatedDTO and toSalonDTO", () => {
  test("created DTO has three fields", () => {
    const r = makeIntakeRecord();
    expect(toIntakeCreatedDTO(r)).toEqual({ id: r.id, status: r.status, createdAt: r.createdAt });
  });

  test("salon DTO equals the config, field for field", () => {
    expect(toSalonDTO(TEST_SALON)).toEqual(TEST_SALON);
    const real = getSalonConfig(null);
    expect(JSON.stringify(toSalonDTO(real))).toBe(JSON.stringify(real));
    expect(toSalonDTO({ ...TEST_SALON, ownerId: "x" } as never)).toEqual(TEST_SALON);
  });
});
