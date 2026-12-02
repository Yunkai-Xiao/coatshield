// The Postgres AccountRepo against a real database: the shared contract, then what only a real
// database shows (concurrent counters, cascades, what is stored).
import { randomUUID } from "node:crypto";
import { expect, test } from "vitest";
import { newSessionToken, sessionIdOf } from "@/server/auth/token";
import { createPostgresAccounts } from "@/server/repos/postgres/accounts";
import { accountContract, newUser } from "../unit/server/account-contract";
import { describeDb, useTestSql } from "./helpers";

describeDb("postgres accounts", () => {
  const db = useTestSql({ max: 8 });

  accountContract("contract", () => createPostgresAccounts({ sql: db() }));

  test("20 parallel hits on one key count 1 to 20", async () => {
    const repo = createPostgresAccounts({ sql: db() });
    const key = `test:${randomUUID().slice(0, 20)}`;
    const now = new Date();
    const counts = await Promise.all(Array.from({ length: 20 }, () => repo.hit(key, 60_000, now)));
    expect([...counts].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  test("deleting a user deletes their sessions", async () => {
    const repo = createPostgresAccounts({ sql: db() });
    const user = newUser();
    const token = newSessionToken();
    const sessionId = sessionIdOf(token)!;
    const now = new Date();
    await repo.signIn({
      user,
      sessionId,
      expiresAt: new Date(now.getTime() + 60_000),
      replaceSessionId: null,
      maxSessions: 10,
      now,
    });
    const stored = await db()<{ id: string }[]>`select id from app.sessions where user_id = ${user.id}`;
    expect(stored.map((r) => r.id)).toEqual([sessionId]);
    expect(stored[0].id).not.toBe(token);
    await db()`delete from app.users where id = ${user.id}`;
    const left = await db()`select 1 from app.sessions where id = ${sessionId}`;
    expect(left).toHaveLength(0);
  });

  test("a stored email must be lower-case", async () => {
    const repo = createPostgresAccounts({ sql: db() });
    const now = new Date();
    await expect(
      repo.signIn({
        user: { id: randomUUID(), email: "Upper@Example.test" },
        sessionId: sessionIdOf(newSessionToken())!,
        expiresAt: new Date(now.getTime() + 60_000),
        replaceSessionId: null,
        maxSessions: 10,
        now,
      })
    ).rejects.toThrow();
  });
});
