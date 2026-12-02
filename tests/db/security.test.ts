// Nothing in schema app is reachable through Supabase's API roles (created as NOLOGIN roles on a
// plain Postgres by the first migration, so the same check runs locally and in CI).
import { expect, test } from "vitest";
import { auditSecurity } from "../../scripts/db/lib/audit";
import { describeDb, useTestSql } from "./helpers";

describeDb("database security", () => {
  const db = useTestSql({ max: 1 });

  test("the audit finds no problems", async () => {
    expect(await auditSecurity(db())).toEqual([]);
  });

  for (const role of ["anon", "authenticated", "service_role"]) {
    test(`${role} can neither read nor write`, async () => {
      const attempt = (statement: "select" | "insert") =>
        db().begin(async (tx) => {
          await tx`select set_config('role', ${role}, true)`;
          if (statement === "select") await tx`select * from app.intakes`;
          else await tx`insert into app.salons (slug) values ('evil')`;
        });
      await expect(attempt("select")).rejects.toMatchObject({ code: "42501" });
      await expect(attempt("insert")).rejects.toMatchObject({ code: "42501" });
    });
  }
});
