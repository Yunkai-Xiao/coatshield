// Repo implementation 3: Postgres (schema in supabase/migrations). No server-only import, so the
// database tests construct it directly with their own client and salon.
//
// Demo sandboxes copy the seeds on first write: a visitor with no live sandbox sees the salon's
// shared rows (sandbox_id is null); on their first write a sandbox row is created and the shared
// rows are copied into it, in one transaction. From then on their view is exactly the rows of
// their sandbox. The sandbox key is sha256(cookie), never the cookie. All SQL is tagged-template:
// every value is a parameter.
import type { ISql, Sql } from "postgres";
import type { SalonConfig } from "@/lib/types";
import { parseDemoSid } from "@/server/demo-sid";
import { sessionExpired, vaccineVerificationUnavailable } from "@/server/errors";
import {
  MAX_INTAKES_PER_SANDBOX,
  MAX_SANDBOXES,
  MAX_VERIFICATIONS_PER_SANDBOX,
  PG_DEMO_MAX_BYTES,
} from "@/server/demo/limits";
import { errorFields, logEvent } from "@/server/log";
import { pickPolicyFields, type SalonPolicyUpdate } from "@/shared/schemas/salon";
import type { ReadScope, Repos, VaccineVerification } from "../types";
import { guard } from "./errors";
import {
  INTAKE_DATA_COLUMNS,
  intakeToRow,
  payloadBytes,
  rowToIntake,
  rowToSalon,
  SALON_DATA_COLUMNS,
  sandboxKey,
  type IntakeDataRow,
  type SalonDataRow,
} from "./mapping";

export interface PostgresLimits {
  intakesPerSandbox: number;
  maxSandboxes: number;
  maxBytes: number;
}

export interface PostgresReposOptions {
  sql: Sql;
  salonId: string;
  limits?: Partial<PostgresLimits>;
}

type IntakeRow = IntakeDataRow & { salon_slug: string };

interface VerificationRow {
  id: string;
  result: VaccineVerification["result"];
  issued_at: Date;
  expires_at: Date;
}

/** At most this many evictions after one write (the byte ceiling). */
const MAX_EVICTION_ROUNDS = 25;
/** Passes through ensureSandbox when its row is created or deleted concurrently. */
const MAX_ENSURE_ATTEMPTS = 3;

export function createPostgresRepos(opts: PostgresReposOptions): Repos {
  const { sql, salonId } = opts;
  const limits: PostgresLimits = {
    intakesPerSandbox: MAX_INTAKES_PER_SANDBOX,
    maxSandboxes: MAX_SANDBOXES,
    maxBytes: PG_DEMO_MAX_BYTES,
    ...opts.limits,
  };

  const liveKey = (scope: ReadScope): string | null =>
    scope.sandboxId ? sandboxKey(scope.sandboxId) : null;

  const intakeColumns = (q: ISql) => q(INTAKE_DATA_COLUMNS);

  /** A live sandbox sees only its own rows; anyone else sees the salon's shared rows. */
  const visible = (q: ISql, key: string | null) => q`
    i.salon_id = ${salonId}
    and case
      when exists (
        select 1 from app.demo_sandboxes d
        where d.id = ${key} and d.salon_id = ${salonId} and d.expires_at > now()
      ) then i.sandbox_id = ${key}
      else i.sandbox_id is null
    end
  `;

  const slugOf = (q: ISql) => q`(select s.slug from app.salons s where s.id = ${salonId})`;

  /**
   * Inside a transaction: makes sure this visitor's sandbox exists and is live, and locks its row
   * so writes to one sandbox run one after the other. Returns the sandbox key.
   *
   * An id that has expired is never written under: that visitor could not read the data back. It
   * is a 409 session_expired (the browser's cookie has expired by then too, so the next request
   * starts a new sandbox). Expiry is checked against the id first (app clock), then against the
   * database's clock_timestamp() after every lock is held: now() is the transaction's start time
   * and would miss an expiry that happened while waiting for a lock. Reads use the same database
   * clock, so a sandbox is never created that reads would already treat as expired.
   * Creating a sandbox takes the salon row's lock, so concurrent first writes cannot push the
   * salon past its sandbox cap.
   */
  async function ensureSandbox(tx: ISql, sid: string): Promise<string> {
    const parsed = parseDemoSid(sid, Date.now());
    if (!parsed) throw sessionExpired();
    const key = sandboxKey(sid);

    const expiresAt = new Date(parsed.expiresAt);
    /** After the locks: is this sandbox still live by the database's current clock? */
    const liveNow = async () => {
      const [{ live }] = await tx<{ live: boolean }[]>`
        select ${expiresAt}::timestamptz > clock_timestamp() as live
      `;
      return live;
    };

    for (let attempt = 0; attempt < MAX_ENSURE_ATTEMPTS; attempt += 1) {
      const existing = await tx<{ salon_id: string }[]>`
        select salon_id from app.demo_sandboxes where id = ${key} for update
      `;
      if (existing.length === 1) {
        if (existing[0].salon_id !== salonId) throw new Error("Sandbox belongs to another salon");
        // The row's own expiry (the same instant as the id's), read after the lock was granted.
        const [{ live }] = await tx<{ live: boolean }[]>`
          select expires_at > clock_timestamp() as live from app.demo_sandboxes where id = ${key}
        `;
        if (!live) throw sessionExpired();
        return key;
      }

      // No row (never created, or evicted, or expired and deleted): create it, one creation at a
      // time per salon. FOR NO KEY UPDATE does not block the foreign-key checks of other writes.
      await tx`select 1 from app.salons where id = ${salonId} for no key update`;
      if (!(await liveNow())) throw sessionExpired();
      const inserted = await tx`
        insert into app.demo_sandboxes (id, salon_id, issued_at, expires_at)
        values (${key}, ${salonId}, ${new Date(parsed.issuedAt)}, ${expiresAt})
        on conflict (id) do nothing
        returning id
      `;
      // Created by a concurrent request since the check above: lock it on the next pass.
      if (inserted.length === 0) continue;

      // First write: this sandbox starts as a copy of the salon's shared rows.
      await tx`
        insert into app.intakes (salon_id, sandbox_id, source, ${intakeColumns(tx)})
        select salon_id, ${key}::text, source, ${intakeColumns(tx)}
        from app.intakes
        where salon_id = ${salonId} and sandbox_id is null
      `;
      // This salon's expired sandboxes go now (their rows cascade); 3b adds a daily job. Never
      // another salon's rows, never the sandbox just created.
      await tx`
        delete from app.demo_sandboxes
        where salon_id = ${salonId} and id <> ${key} and expires_at <= clock_timestamp()
      `;
      // This salon keeps its most recently updated sandboxes, never evicting the current one.
      await tx`
        delete from app.demo_sandboxes
        where id in (
          select id from app.demo_sandboxes
          where salon_id = ${salonId} and id <> ${key}
          order by updated_at desc, id desc
          offset ${Math.max(0, limits.maxSandboxes - 1)}
        )
      `;
      return key;
    }
    throw new Error("The demo sandbox changed concurrently too many times");
  }

  const touch = (tx: ISql, key: string) =>
    tx`update app.demo_sandboxes set updated_at = now() where id = ${key}`;

  /**
   * Best effort, after a write committed (an add, a longer note, or a first write's seed copies):
   * evicts the least recently updated other sandboxes while the salon is over the byte ceiling.
   */
  async function enforceByteCeiling(key: string): Promise<void> {
    try {
      for (let round = 0; round < MAX_EVICTION_ROUNDS; round += 1) {
        const evicted = await sql`
          delete from app.demo_sandboxes
          where id = (
            select id from app.demo_sandboxes
            where salon_id = ${salonId} and id <> ${key}
            order by updated_at asc, id asc
            limit 1
          )
          and (
            select coalesce(sum(payload_bytes), 0) from app.intakes
            where salon_id = ${salonId} and sandbox_id is not null
          ) > ${limits.maxBytes}
          returning id
        `;
        if (evicted.length === 0) return;
      }
    } catch (err) {
      // The write is saved; the next write tries again.
      logEvent("warn", "db.cleanup_failed", errorFields(err));
    }
  }

  async function getSalon(q: ISql, scope: ReadScope): Promise<SalonConfig> {
    const key = liveKey(scope);
    const rows = await q<(SalonDataRow & { overrides: SalonPolicyUpdate | null })[]>`
      select ${q(SALON_DATA_COLUMNS)}, (
        select d.salon_overrides from app.demo_sandboxes d
        where d.id = ${key} and d.salon_id = ${salonId} and d.expires_at > now()
      ) as overrides
      from app.salons
      where id = ${salonId}
    `;
    if (rows.length === 0) throw new Error("Salon is not seeded");
    const { overrides, ...row } = rows[0];
    return { ...rowToSalon(row), ...pickPolicyFields(overrides ?? {}) };
  }

  return {
    intakes: {
      list: (scope) =>
        guard(async () => {
          const rows = await sql<IntakeRow[]>`
            select ${slugOf(sql)} as salon_slug, ${intakeColumns(sql)}
            from app.intakes i
            where ${visible(sql, liveKey(scope))}
            order by i.created_at desc, i.public_id desc
          `;
          return rows.map((row) => rowToIntake(row, row.salon_slug));
        }, { retry: true }),

      exists: (scope, id) =>
        guard(async () => {
          const rows = await sql`
            select 1 from app.intakes i
            where ${visible(sql, liveKey(scope))} and i.public_id = ${id}
            limit 1
          `;
          return rows.length === 1;
        }, { retry: true }),

      add: (scope, record, options) =>
        guard(async () => {
          const key = await sql.begin(async (tx) => {
            const key = await ensureSandbox(tx, scope.sandboxId);
            if (options?.consumeVerificationId) {
              // Marked used in the same transaction as the insert: a refused or failed insert
              // leaves it usable, and two submissions racing for it cannot both succeed.
              const now = options.now ?? new Date();
              const used = await tx`
                update app.vaccine_verifications
                set consumed_at = clock_timestamp(), consumed_by_public_id = ${record.id}
                where id = ${options.consumeVerificationId}
                  and salon_id = ${salonId}
                  and sandbox_id = ${key}
                  and consumed_at is null
                  and expires_at > greatest(${now}::timestamptz, clock_timestamp())
                returning 1
              `;
              if (used.length !== 1) throw vaccineVerificationUnavailable();
            }
            const row = { ...intakeToRow(record), salon_id: salonId, sandbox_id: key, source: "intake_form" };
            await tx`insert into app.intakes ${tx(row)}`;
            // Newest cards win: the same cap as the JSON store.
            await tx`
              delete from app.intakes
              where id in (
                select id from app.intakes
                where sandbox_id = ${key} and source = 'intake_form'
                order by created_at desc, public_id desc
                offset ${limits.intakesPerSandbox}
              )
            `;
            await touch(tx, key);
            return key;
          });
          await enforceByteCeiling(key);
          return structuredClone(record);
        }, { retry: false }),

      update: (scope, id, patch) =>
        guard(async () => {
          // Only these two properties of the patch are ever read.
          const status = patch.status ?? null;
          const note = patch.internalGroomerNote ?? null;
          const { key, updated } = await sql.begin(async (tx) => {
            const key = await ensureSandbox(tx, scope.sandboxId);
            const rows = await tx<(IntakeRow & { row_id: string })[]>`
              update app.intakes
              set status = coalesce(${status}, status),
                  internal_groomer_note = coalesce(${note}, internal_groomer_note),
                  updated_at = now()
              where salon_id = ${salonId} and sandbox_id = ${key} and public_id = ${id}
              returning id as row_id, ${slugOf(tx)} as salon_slug, ${intakeColumns(tx)}
            `;
            const updated = rows.length === 1 ? rowToIntake(rows[0], rows[0].salon_slug) : null;
            // The stored size follows the record (a note changes it), so the byte ceiling stays true.
            if (updated) {
              await tx`
                update app.intakes set payload_bytes = ${payloadBytes(updated)}
                where id = ${rows[0].row_id}
              `;
            }
            await touch(tx, key);
            return { key, updated };
          });
          await enforceByteCeiling(key);
          return updated;
        }, { retry: false }),

      remove: (scope, id) =>
        guard(async () => {
          const { key, removed } = await sql.begin(async (tx) => {
            const key = await ensureSandbox(tx, scope.sandboxId);
            const rows = await tx`
              delete from app.intakes
              where salon_id = ${salonId} and sandbox_id = ${key} and public_id = ${id}
              returning 1
            `;
            await touch(tx, key);
            return { key, removed: rows.length === 1 };
          });
          // A first write copies the seed cards, which count toward the ceiling.
          await enforceByteCeiling(key);
          return removed;
        }, { retry: false }),
    },

    salons: {
      get: (scope) => guard(() => getSalon(sql, scope), { retry: true }),

      updatePolicy: (scope, patch) =>
        guard(async () => {
          const picked = pickPolicyFields(patch);
          // The answer is read in the same transaction as the write: what was saved, even if the
          // connection drops after the commit or the sandbox changes later.
          const { key, salon } = await sql.begin(async (tx) => {
            const key = await ensureSandbox(tx, scope.sandboxId);
            await tx`
              update app.demo_sandboxes
              set salon_overrides = salon_overrides || ${tx.json(picked)}::jsonb,
                  updated_at = now()
              where id = ${key}
            `;
            return { key, salon: await getSalon(tx, scope) };
          });
          // Best effort, never throws: a committed save is reported as saved.
          await enforceByteCeiling(key);
          return salon;
        }, { retry: false }),
    },

    vaccineVerifications: {
      issue: (scope, verification) =>
        guard(async () => {
          const key = await sql.begin(async (tx) => {
            const key = await ensureSandbox(tx, scope.sandboxId);
            await tx`
              insert into app.vaccine_verifications
                (id, salon_id, sandbox_id, result, issued_at, expires_at)
              values (
                ${verification.id}, ${salonId}, ${key}, ${tx.json(verification.result)},
                ${new Date(verification.issuedAt)}, ${new Date(verification.expiresAt)}
              )
            `;
            // The sandbox keeps its newest few; an intake can reference only one.
            await tx`
              delete from app.vaccine_verifications
              where id in (
                select id from app.vaccine_verifications
                where sandbox_id = ${key}
                order by issued_at desc, id desc
                offset ${MAX_VERIFICATIONS_PER_SANDBOX}
              )
            `;
            await touch(tx, key);
            return key;
          });
          // A check can be a visitor's first write, which copies the seed cards (as add does).
          await enforceByteCeiling(key);
        }, { retry: false }),

      find: (scope, id, now) =>
        guard(async () => {
          const key = liveKey(scope);
          if (key === null) return null;
          const rows = await sql<VerificationRow[]>`
            select v.id, v.result, v.issued_at, v.expires_at
            from app.vaccine_verifications v
            where v.id = ${id}
              and v.salon_id = ${salonId}
              and v.sandbox_id = ${key}
              and v.consumed_at is null
              and v.expires_at > ${now}
              and exists (
                select 1 from app.demo_sandboxes d
                where d.id = v.sandbox_id and d.salon_id = ${salonId} and d.expires_at > now()
              )
          `;
          if (rows.length !== 1) return null;
          const r = rows[0];
          return {
            id: r.id,
            issuedAt: r.issued_at.toISOString(),
            expiresAt: r.expires_at.toISOString(),
            result: {
              clinicName: r.result.clinicName,
              rabiesExpiry: r.result.rabiesExpiry,
              dhppExpiry: r.result.dhppExpiry,
              bordetellaExpiry: r.result.bordetellaExpiry,
              confidence: r.result.confidence,
              providerUsed: r.result.providerUsed,
            },
          };
        }, { retry: true }),
    },
  };
}
