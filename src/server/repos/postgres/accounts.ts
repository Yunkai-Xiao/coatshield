// Accounts and sessions in Postgres (supabase/migrations/20261202000100_accounts.sql). No
// server-only import, so the database tests construct it with their own client. All SQL is
// tagged-template: every value is a parameter. Session ids are sha256(cookie token) in hex.
import type { Sql } from "postgres";
import type { AccountRepo } from "../types";
import { guard } from "./errors";

/** Rate-limit rows older than this are deleted on sign-in. */
const RATE_LIMIT_RETENTION_MS = 24 * 60 * 60 * 1000;

export function createPostgresAccounts({ sql }: { sql: Sql }): AccountRepo {
  return {
    signIn({ user, sessionId, expiresAt, replaceSessionId, maxSessions, now }) {
      return guard(
        () =>
          sql.begin(async (tx) => {
            await tx`
              insert into app.users (id, email, created_at, last_sign_in_at)
              values (${user.id}, ${user.email}, ${now}, ${now})
              on conflict (id) do update
                set email = excluded.email, last_sign_in_at = excluded.last_sign_in_at
            `;
            if (replaceSessionId) {
              await tx`delete from app.sessions where id = ${replaceSessionId}`;
            }
            await tx`
              insert into app.sessions (id, user_id, created_at, last_seen_at, expires_at)
              values (${sessionId}, ${user.id}, ${now}, ${now}, ${expiresAt})
            `;
            await tx`
              delete from app.sessions
              where user_id = ${user.id}
                and (
                  expires_at <= ${now}
                  or id not in (
                    select id from app.sessions
                    where user_id = ${user.id} and expires_at > ${now}
                    order by created_at desc, (id = ${sessionId}) desc
                    limit ${maxSessions}
                  )
                )
            `;
            await tx`
              delete from app.rate_limits
              where window_start < ${new Date(now.getTime() - RATE_LIMIT_RETENTION_MS)}
            `;
          }),
        { retry: false }
      ).then(() => undefined);
    },

    async findSessionUser(sessionId, now) {
      const rows = await guard(
        () => sql<{ id: string; email: string }[]>`
          select u.id, u.email
          from app.sessions s join app.users u on u.id = s.user_id
          where s.id = ${sessionId} and s.expires_at > ${now}
        `,
        { retry: true }
      );
      return rows.length === 1 ? { id: rows[0].id, email: rows[0].email } : null;
    },

    async touchSession(sessionId, now, minIntervalMs) {
      await guard(
        () => sql`
          update app.sessions set last_seen_at = ${now}
          where id = ${sessionId} and last_seen_at < ${new Date(now.getTime() - minIntervalMs)}
        `,
        { retry: false }
      );
    },

    async deleteSession(sessionId) {
      await guard(() => sql`delete from app.sessions where id = ${sessionId}`, { retry: false });
    },

    async hit(key, windowMs, now) {
      const windowStart = new Date(now.getTime() - windowMs);
      const rows = await guard(
        () => sql<{ count: number }[]>`
          insert into app.rate_limits as r (key, window_start, count)
          values (${key}, ${now}, 1)
          on conflict (key) do update set
            count = case when r.window_start <= ${windowStart} then 1 else r.count + 1 end,
            window_start = case when r.window_start <= ${windowStart} then ${now} else r.window_start end
          returning count
        `,
        { retry: false }
      );
      return rows[0].count;
    },
  };
}
