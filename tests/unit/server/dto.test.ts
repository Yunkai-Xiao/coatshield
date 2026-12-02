import { describe, expect, test } from "vitest";
import type { IntakeRecord } from "@/lib/types";
import { toIntakeCreatedDTO, toIntakeDTO, toSalonDTO } from "@/server/dto";
import { listIntakes, getSalonConfig } from "@/server/repos/json/store";
import { makeIntakeRecord, makeSealedIntakeRecord, TEST_SALON } from "../../helpers/fixtures";

/** What the desk receives for a record: the record plus agreementCheck, without verificationId. */
function expectedDTO(r: IntakeRecord, agreementCheck: "ok" | "mismatch" | "not_stored") {
  const { verificationId: _omit, ...vaccine } = r.vaccine;
  void _omit;
  return { ...r, vaccine, waiver: { ...r.waiver, agreementCheck } };
}

describe("toIntakeDTO", () => {
  test("every seed: the record plus agreementCheck ok, byte for byte", () => {
    for (const seed of listIntakes(null)) {
      expect(toIntakeDTO(seed)).toEqual(expectedDTO(seed, "ok"));
      expect(JSON.stringify(toIntakeDTO(seed))).toBe(JSON.stringify(expectedDTO(seed, "ok")));
    }
  });

  test("with and without internalGroomerNote", () => {
    const without = makeIntakeRecord();
    expect(toIntakeDTO(without)).toEqual(expectedDTO(without, "not_stored"));
    expect(toIntakeDTO(without)).not.toHaveProperty("internalGroomerNote");
    const withNote = makeIntakeRecord({ internalGroomerNote: "Quiet room" });
    expect(JSON.stringify(toIntakeDTO(withNote))).toBe(JSON.stringify(expectedDTO(withNote, "not_stored")));
  });

  test("U25 agreementCheck is ok, mismatch or not_stored; verificationId is never sent", () => {
    const sealed = makeSealedIntakeRecord();
    const dto = toIntakeDTO(sealed);
    expect(dto.waiver.agreementCheck).toBe("ok");
    expect(dto.vaccine).not.toHaveProperty("verificationId");
    expect(dto.vaccine.verifiedAt).toBe(sealed.vaccine.verifiedAt);
    expect(JSON.stringify(dto)).not.toContain(sealed.vaccine.verificationId!);

    const edited = { ...sealed, waiver: { ...sealed.waiver, agreementText: sealed.waiver.agreementText + "x" } };
    expect(toIntakeDTO(edited).waiver.agreementCheck).toBe("mismatch");
    const rehashed = { ...sealed, waiver: { ...sealed.waiver, agreementSha256: "0".repeat(64) } };
    expect(toIntakeDTO(rehashed).waiver.agreementCheck).toBe("mismatch");
  });

  test("U25 an old record's DTO gains no new key except agreementCheck", () => {
    const old = makeIntakeRecord();
    const dto = toIntakeDTO(old);
    expect(Object.keys(dto.waiver).sort()).toEqual([...Object.keys(old.waiver), "agreementCheck"].sort());
    expect(Object.keys(dto.vaccine).sort()).toEqual(Object.keys(old.vaccine).sort());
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
    expect(dto).toEqual(expectedDTO(makeIntakeRecord(), "not_stored"));
  });
});

describe("toIntakeCreatedDTO and toSalonDTO", () => {
  test("created DTO: id, status, time and the signed agreement's reference", () => {
    const r = makeSealedIntakeRecord();
    expect(toIntakeCreatedDTO(r)).toEqual({
      id: r.id,
      status: r.status,
      createdAt: r.createdAt,
      waiver: {
        signedByName: r.waiver.signedByName,
        agreementVersion: r.waiver.agreementVersion,
        agreementSha256: r.waiver.agreementSha256,
      },
    });
  });

  test("salon DTO equals the config, field for field", () => {
    expect(toSalonDTO(TEST_SALON)).toEqual(TEST_SALON);
    const real = getSalonConfig(null);
    expect(JSON.stringify(toSalonDTO(real))).toBe(JSON.stringify(real));
    expect(toSalonDTO({ ...TEST_SALON, ownerId: "x" } as never)).toEqual(TEST_SALON);
  });
});
