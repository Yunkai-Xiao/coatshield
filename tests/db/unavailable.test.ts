// No database needed: a configured but unreachable database answers 503, never a fallback, and the
// log carries only a code and an error class name.
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { afterAll, afterEach, expect, test } from "vitest";
import { newDemoSid } from "@/server/demo-sid";
import { HttpError } from "@/server/errors";
import { setLogSink, type LogEntry } from "@/server/log";
import { createPostgresRepos } from "@/server/repos/postgres/repos";

// Port 1 on loopback: nothing listens there, so the connection is refused at once.
const sql = postgres("postgres://u:p@127.0.0.1:1/x", { connect_timeout: 2, max: 1, prepare: false });
const repos = createPostgresRepos({ sql, salonId: randomUUID() });
const logged: LogEntry[] = [];
setLogSink((entry) => {
  logged.push(entry);
});

afterEach(() => {
  logged.length = 0;
});
afterAll(async () => {
  setLogSink(null);
  await sql.end({ timeout: 1 });
});

test("a read answers 503 service_unavailable after one retry", async () => {
  const err = await repos.intakes.list({ sandboxId: null }).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(HttpError);
  expect(err).toMatchObject({ status: 503, code: "service_unavailable" });
  expect(logged).toHaveLength(1);
  expect(logged[0]).toMatchObject({ level: "error", event: "db.unavailable" });
  expect(Object.keys(logged[0]).sort()).toEqual(["code", "errName", "event", "level", "ts"]);
  expect(JSON.stringify(logged)).not.toContain("u:p");
});

test("a write answers 503 too", async () => {
  const err = await repos.salons
    .updatePolicy({ sandboxId: newDemoSid(Date.now()) }, { cancellationHours: 1 })
    .catch((e: unknown) => e);
  expect(err).toMatchObject({ status: 503, code: "service_unavailable" });
});
