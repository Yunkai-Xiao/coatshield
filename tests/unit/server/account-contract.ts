// The behaviour every AccountRepo implementation must have (memory in accounts.test.ts, Postgres
// in tests/db/postgres-accounts.test.ts). Ids are random, so suites can share a database.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { describe, expect, test } from "vitest";
import type { AccountRepo, UserRecord } from "@/server/repos/types";

const DAY = 24 * 60 * 60 * 1000;
// Near the real clock: Postgres sign-in housekeeping deletes counters older than T0 - 24h, and the
// auth API suite shares the database (a far-future T0 would delete its live rate-limit rows).
const T0 = new Date(Math.floor(Date.now() / 1000) * 1000);
const at = (ms: number) => new Date(T0.getTime() + ms);

export const newSessionId = () => createHash("sha256").update(randomBytes(32)).digest("hex");
export const newUser = (): UserRecord => {
  const id = randomUUID();
  return { id, email: `u-${id.slice(0, 8)}@example.test` };
};

export function accountContract(name: string, makeRepo: () => AccountRepo) {
  describe(name, () => {
    const signIn = (
      repo: AccountRepo,
      user: UserRecord,
      opts: { sessionId?: string; now?: Date; ttl?: number; replace?: string | null; max?: number } = {}
    ) => {
      const now = opts.now ?? T0;
      const sessionId = opts.sessionId ?? newSessionId();
      return repo
        .signIn({
          user,
          sessionId,
          expiresAt: new Date(now.getTime() + (opts.ttl ?? 30 * DAY)),
          replaceSessionId: opts.replace ?? null,
          maxSessions: opts.max ?? 10,
          now,
        })
        .then(() => sessionId);
    };

    test("sign-in creates the user and a findable session", async () => {
      const repo = makeRepo();
      const user = newUser();
      const sid = await signIn(repo, user);
      expect(await repo.findSessionUser(sid, at(1000))).toEqual(user);
      expect(await repo.findSessionUser(newSessionId(), at(1000))).toBeNull();
    });

    test("signing in again with a new email updates it", async () => {
      const repo = makeRepo();
      const user = newUser();
      const first = await signIn(repo, user);
      const renamed = { id: user.id, email: `new-${user.email}` };
      await signIn(repo, renamed, { now: at(1000) });
      expect(await repo.findSessionUser(first, at(2000))).toEqual(renamed);
    });

    test("replaceSessionId removes the browser's previous session", async () => {
      const repo = makeRepo();
      const user = newUser();
      const old = await signIn(repo, user);
      const fresh = await signIn(repo, user, { now: at(1000), replace: old });
      expect(await repo.findSessionUser(old, at(2000))).toBeNull();
      expect(await repo.findSessionUser(fresh, at(2000))).toEqual(user);
    });

    test("an expired session is not found, and the next sign-in deletes it", async () => {
      const repo = makeRepo();
      const user = newUser();
      const short = await signIn(repo, user, { ttl: 1000 });
      expect(await repo.findSessionUser(short, at(999))).toEqual(user);
      expect(await repo.findSessionUser(short, at(1000))).toBeNull();
      await signIn(repo, user, { now: at(5000) });
      // Even "before" its expiry, a deleted row cannot come back.
      expect(await repo.findSessionUser(short, at(0))).toBeNull();
    });

    test("only the newest maxSessions survive", async () => {
      const repo = makeRepo();
      const user = newUser();
      const a = await signIn(repo, user, { now: at(0), max: 2 });
      const b = await signIn(repo, user, { now: at(1000), max: 2 });
      const c = await signIn(repo, user, { now: at(2000), max: 2 });
      expect(await repo.findSessionUser(a, at(3000))).toBeNull();
      expect(await repo.findSessionUser(b, at(3000))).toEqual(user);
      expect(await repo.findSessionUser(c, at(3000))).toEqual(user);
    });

    test("deleteSession is idempotent and touches no other user", async () => {
      const repo = makeRepo();
      const alice = newUser();
      const bob = newUser();
      const a = await signIn(repo, alice);
      const b = await signIn(repo, bob);
      await repo.deleteSession(a);
      await repo.deleteSession(a);
      expect(await repo.findSessionUser(a, at(1000))).toBeNull();
      expect(await repo.findSessionUser(b, at(1000))).toEqual(bob);
    });

    test("touchSession keeps the session and respects the interval", async () => {
      const repo = makeRepo();
      const user = newUser();
      const sid = await signIn(repo, user);
      await repo.touchSession(sid, at(1000), 3_600_000);
      await repo.touchSession(sid, at(4_000_000), 3_600_000);
      await repo.touchSession(newSessionId(), at(4_000_000), 3_600_000);
      expect(await repo.findSessionUser(sid, at(4_000_001))).toEqual(user);
    });

    test("hit counts inside a window and restarts after it", async () => {
      const repo = makeRepo();
      const key = `test:${randomUUID().slice(0, 20)}`;
      const other = `test:${randomUUID().slice(0, 20)}`;
      expect(await repo.hit(key, 60_000, at(0))).toBe(1);
      expect(await repo.hit(key, 60_000, at(1000))).toBe(2);
      expect(await repo.hit(key, 60_000, at(59_000))).toBe(3);
      expect(await repo.hit(other, 60_000, at(59_000))).toBe(1);
      expect(await repo.hit(key, 60_000, at(60_000))).toBe(1);
      expect(await repo.hit(key, 60_000, at(61_000))).toBe(2);
    });
  });
}
