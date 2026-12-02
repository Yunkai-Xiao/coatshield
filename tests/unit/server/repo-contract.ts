// The behaviour every Repos implementation must have (run by repos.test.ts for each one).
import { describe, expect, test } from "vitest";
import { randomBytes } from "node:crypto";
import type { IntakePatch, Repos, VaccineVerification, WriteScope } from "@/server/repos/types";
import type { SalonPolicyUpdate } from "@/shared/schemas/salon";
import { makeIntakeRecord } from "../../helpers/fixtures";

export interface ContractSubject {
  repos: Repos;
  /** Cards a new scope sees (the seeds). */
  baseline: number;
  scopeA: WriteScope;
  scopeB: WriteScope;
  /** The slug the repos report for this salon (Postgres maps it from the salon row). */
  salonSlug?: string;
}

let counter = 0;
function newRecord(subject: ContractSubject) {
  counter += 1;
  return makeIntakeRecord({
    ...(subject.salonSlug ? { salonSlug: subject.salonSlug } : {}),
    id: `cs-contract${String(counter).padStart(4, "0")}`,
    // Later than any seed, so it sorts first.
    createdAt: new Date(Date.parse("2030-01-01T00:00:00Z") + counter).toISOString(),
  });
}

const NOBODY = { sandboxId: null };

const HOUR = 60 * 60 * 1000;

function newVerification(issuedAt = Date.now(), ttl = 2 * HOUR): VaccineVerification {
  return {
    id: `vv-${randomBytes(16).toString("hex")}`,
    issuedAt: new Date(issuedAt).toISOString(),
    expiresAt: new Date(issuedAt + ttl).toISOString(),
    result: {
      clinicName: "Contract Clinic",
      rabiesExpiry: "2030-01-01",
      dhppExpiry: "2030-01-01",
      bordetellaExpiry: "2030-01-01",
      confidence: 0.9,
      providerUsed: "demo",
    },
  };
}

export function repoContract(name: string, make: () => ContractSubject) {
  describe(name, () => {
    test("a new scope lists the baseline", async () => {
      const subject = make();
      const { repos, baseline, scopeA } = subject;
      expect(await repos.intakes.list(scopeA)).toHaveLength(baseline);
      expect(await repos.intakes.list(NOBODY)).toHaveLength(baseline);
    });

    test("add puts the card first in its own scope only", async () => {
      const subject = make();
      const { repos, baseline, scopeA, scopeB } = subject;
      const record = newRecord(subject);
      const added = await repos.intakes.add(scopeA, record);
      expect(added).toEqual(record);
      const listA = await repos.intakes.list(scopeA);
      expect(listA).toHaveLength(baseline + 1);
      expect(listA[0]).toEqual(record);
      expect(await repos.intakes.list(scopeB)).toHaveLength(baseline);
      expect(await repos.intakes.list(NOBODY)).toHaveLength(baseline);
    });

    test("exists is true only in the owning scope", async () => {
      const subject = make();
      const { repos, scopeA, scopeB } = subject;
      const record = newRecord(subject);
      await repos.intakes.add(scopeA, record);
      expect(await repos.intakes.exists(scopeA, record.id)).toBe(true);
      expect(await repos.intakes.exists(scopeB, record.id)).toBe(false);
      expect(await repos.intakes.exists(NOBODY, record.id)).toBe(false);
      expect(await repos.intakes.exists(scopeA, "cs-unknown")).toBe(false);
    });

    test("update returns the updated record and is invisible elsewhere", async () => {
      const subject = make();
      const { repos, scopeA, scopeB } = subject;
      const record = newRecord(subject);
      await repos.intakes.add(scopeA, record);
      const updated = await repos.intakes.update(scopeA, record.id, {
        status: "approved",
        internalGroomerNote: "Bring the small clippers",
      });
      expect(updated).toEqual({
        ...record,
        status: "approved",
        internalGroomerNote: "Bring the small clippers",
      });
      expect((await repos.intakes.list(scopeA))[0].status).toBe("approved");
      expect(await repos.intakes.update(scopeB, record.id, { status: "approved" })).toBeNull();
      expect(await repos.intakes.remove(scopeB, record.id)).toBe(false);
      expect(await repos.intakes.exists(scopeA, record.id)).toBe(true);
    });

    test("an update with only undefined fields changes nothing", async () => {
      const subject = make();
      const { repos, scopeA } = subject;
      const record = newRecord(subject);
      await repos.intakes.add(scopeA, record);
      const updated = await repos.intakes.update(scopeA, record.id, {
        status: undefined,
        internalGroomerNote: "x",
      });
      expect(updated?.status).toBe(record.status);
    });

    test("remove then exists is false", async () => {
      const subject = make();
      const { repos, baseline, scopeA } = subject;
      const record = newRecord(subject);
      await repos.intakes.add(scopeA, record);
      expect(await repos.intakes.remove(scopeA, record.id)).toBe(true);
      expect(await repos.intakes.exists(scopeA, record.id)).toBe(false);
      expect(await repos.intakes.list(scopeA)).toHaveLength(baseline);
      expect(await repos.intakes.remove(scopeA, record.id)).toBe(false);
    });

    test("salons.get returns the defaults for a new scope", async () => {
      const subject = make();
      const { repos, scopeA } = subject;
      expect(await repos.salons.get(scopeA)).toEqual(await repos.salons.get(NOBODY));
    });

    test("updatePolicy is per scope and never changes the slug", async () => {
      const subject = make();
      const { repos, scopeA, scopeB } = subject;
      const defaults = await repos.salons.get(NOBODY);
      const updated = await repos.salons.updatePolicy(scopeA, {
        dematRatePer15Min: 42,
        threeStrikeMattingRule: false,
      });
      expect(updated).toEqual({ ...defaults, dematRatePer15Min: 42, threeStrikeMattingRule: false });
      expect(await repos.salons.get(scopeA)).toEqual(updated);
      expect(await repos.salons.get(scopeB)).toEqual(defaults);
      expect((await repos.salons.get(scopeA)).slug).toBe(defaults.slug);

      const again = await repos.salons.updatePolicy(scopeA, { cancellationHours: 12 });
      expect(again.dematRatePer15Min).toBe(42);
      expect(again.cancellationHours).toBe(12);
    });

    test("updatePolicy stores only the editable policy fields", async () => {
      const subject = make();
      const { repos, scopeA } = subject;
      const defaults = await repos.salons.get(NOBODY);
      // A SalonConfig-shaped object is structurally assignable to SalonPolicyUpdate.
      const smuggled = {
        ...defaults,
        slug: "evil",
        currency: "USD",
        address: "1 Evil St",
        dematRatePer15Min: 33,
      } as unknown as SalonPolicyUpdate;
      const updated = await repos.salons.updatePolicy(scopeA, smuggled);
      const stored = await repos.salons.get(scopeA);
      for (const salon of [updated, stored]) {
        expect(salon.slug).toBe(defaults.slug);
        expect(salon.currency).toBe(defaults.currency);
        expect(salon.address).toBe(defaults.address);
        expect(salon.dematRatePer15Min).toBe(33);
      }
    });

    test("update stores only status and internalGroomerNote", async () => {
      const subject = make();
      const { repos, scopeA } = subject;
      const record = newRecord(subject);
      await repos.intakes.add(scopeA, record);
      const smuggled = { status: "approved", ownerName: "Evil", salonSlug: "evil" } as unknown as IntakePatch;
      const updated = await repos.intakes.update(scopeA, record.id, smuggled);
      const stored = (await repos.intakes.list(scopeA))[0];
      for (const intake of [updated!, stored]) {
        expect(intake.status).toBe("approved");
        expect(intake.ownerName).toBe(record.ownerName);
        expect(intake.salonSlug).toBe(record.salonSlug);
      }
    });

    test("returned objects can be mutated without changing later reads", async () => {
      const subject = make();
      const { repos, scopeA } = subject;
      const record = newRecord(subject);
      const added = await repos.intakes.add(scopeA, record);
      added.ownerName = "Mutated";
      record.petName = "Mutated";
      const listed = await repos.intakes.list(scopeA);
      listed[0].assessment.mattingRisk = "low";
      listed[0].status = "approved";
      const again = (await repos.intakes.list(scopeA))[0];
      expect(again.ownerName).not.toBe("Mutated");
      expect(again.petName).not.toBe("Mutated");
      expect(again.assessment.mattingRisk).toBe("high");
      expect(again.status).toBe("pending");

      const seedsBefore = await repos.intakes.list(NOBODY);
      for (const seed of seedsBefore) {
        seed.assessment.mattingZones.push("Mutated");
        seed.temperament.medicalNotes = "Mutated";
      }
      expect(JSON.stringify(await repos.intakes.list(NOBODY))).not.toContain("Mutated");

      const salon = await repos.salons.get(scopeA);
      salon.languages.push("en");
      salon.name = "Mutated";
      const salonAgain = await repos.salons.get(scopeA);
      expect(salonAgain.name).not.toBe("Mutated");
      expect(salonAgain.languages).toHaveLength(4);
    });

    test("a verification is found only in the scope that issued it, as issued", async () => {
      const { repos, scopeA, scopeB } = make();
      const v = newVerification();
      await repos.vaccineVerifications.issue(scopeA, v);
      const now = new Date();
      expect(await repos.vaccineVerifications.find(scopeA, v.id, now)).toEqual(v);
      expect(await repos.vaccineVerifications.find(scopeB, v.id, now)).toBeNull();
      expect(await repos.vaccineVerifications.find(NOBODY, v.id, now)).toBeNull();
      expect(await repos.vaccineVerifications.find(scopeA, "vv-" + "0".repeat(32), now)).toBeNull();
    });

    test("an expired verification is not found and cannot be used", async () => {
      const subject = make();
      const { repos, baseline, scopeA } = subject;
      const v = newVerification(Date.now() - 3 * HOUR);
      await repos.vaccineVerifications.issue(scopeA, v);
      const now = new Date();
      expect(await repos.vaccineVerifications.find(scopeA, v.id, now)).toBeNull();
      await expect(
        repos.intakes.add(scopeA, newRecord(subject), { consumeVerificationId: v.id, now })
      ).rejects.toMatchObject({ status: 409, code: "vaccine_verification_unavailable" });
      expect(await repos.intakes.list(scopeA)).toHaveLength(baseline);
    });

    test("add with a verification uses it: a second find is null and a second add stores nothing", async () => {
      const subject = make();
      const { repos, baseline, scopeA } = subject;
      const v = newVerification();
      await repos.vaccineVerifications.issue(scopeA, v);
      const first = newRecord(subject);
      await repos.intakes.add(scopeA, first, { consumeVerificationId: v.id, now: new Date() });
      expect(await repos.vaccineVerifications.find(scopeA, v.id, new Date())).toBeNull();
      await expect(
        repos.intakes.add(scopeA, newRecord(subject), { consumeVerificationId: v.id, now: new Date() })
      ).rejects.toMatchObject({ status: 409, code: "vaccine_verification_unavailable" });
      const listed = await repos.intakes.list(scopeA);
      expect(listed).toHaveLength(baseline + 1);
      expect(listed[0].id).toBe(first.id);
    });

    test("add with an unknown or another scope's verification stores nothing", async () => {
      const subject = make();
      const { repos, baseline, scopeA, scopeB } = subject;
      const foreign = newVerification();
      await repos.vaccineVerifications.issue(scopeB, foreign);
      for (const id of [foreign.id, "vv-" + "e".repeat(32)]) {
        await expect(
          repos.intakes.add(scopeA, newRecord(subject), { consumeVerificationId: id, now: new Date() })
        ).rejects.toMatchObject({ status: 409, code: "vaccine_verification_unavailable" });
      }
      expect(await repos.intakes.list(scopeA)).toHaveLength(baseline);
      // The other scope's verification is untouched.
      expect(await repos.vaccineVerifications.find(scopeB, foreign.id, new Date())).not.toBeNull();
    });

    test("a scope keeps its five newest verifications", async () => {
      const { repos, scopeA } = make();
      const base = Date.now();
      const issued = Array.from({ length: 7 }, (_, i) => newVerification(base + i * 1000));
      for (const v of issued) await repos.vaccineVerifications.issue(scopeA, v);
      const now = new Date(base + 10_000);
      const found = await Promise.all(issued.map((v) => repos.vaccineVerifications.find(scopeA, v.id, now)));
      expect(found.map((f) => f !== null)).toEqual([false, false, true, true, true, true, true]);
    });
  });
}
