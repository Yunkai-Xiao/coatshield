// Storage interfaces. Services depend on these; only src/server/container.ts picks an
// implementation (today: ./json, the sandboxed demo store; Phase 3 adds Postgres).
//
// The scope is the tenant key. Today it is the demo sandbox (the visitor's cookie); Phase 4 adds
// a salon id. Callers never construct a scope by hand outside the session module and tests.
import type { IntakeRecord, IntakeStatus, SalonConfig } from "@/lib/types";
import type { SalonPolicyUpdate } from "@/shared/schemas/salon";

/** Reading needs no sandbox: `null` sees only the shared seed data. */
export interface ReadScope {
  sandboxId: string | null;
}

/** Writing always happens inside a sandbox. */
export interface WriteScope {
  sandboxId: string;
}

export interface IntakePatch {
  status?: IntakeStatus;
  internalGroomerNote?: string;
}

export interface IntakeRepo {
  /** Newest first. */
  list(scope: ReadScope): Promise<IntakeRecord[]>;
  exists(scope: ReadScope, id: string): Promise<boolean>;
  add(scope: WriteScope, record: IntakeRecord): Promise<IntakeRecord>;
  /** `null` when the id is not visible in this scope. */
  update(scope: WriteScope, id: string, patch: IntakePatch): Promise<IntakeRecord | null>;
  /** `false` when the id is not visible in this scope. */
  remove(scope: WriteScope, id: string): Promise<boolean>;
}

export interface SalonRepo {
  get(scope: ReadScope): Promise<SalonConfig>;
  /** Stores the patch's defined fields for this scope only. */
  updatePolicy(scope: WriteScope, patch: SalonPolicyUpdate): Promise<SalonConfig>;
}

export interface Repos {
  intakes: IntakeRepo;
  salons: SalonRepo;
}
