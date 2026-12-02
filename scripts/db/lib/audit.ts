// The database security audit: run by `npm run db:audit` (CI, the production migration workflow)
// and by tests/db/security.test.ts. Returns the problems found; an empty list passes.
//
// What must hold for schema app: it exists; every table has row-level security on and no
// policies (3a defines none); neither the schema nor any object in it grants anything to anyone
// but its owner (this covers PUBLIC and every API role at once); and none of Supabase's API roles
// can even use the schema.
import type { ISql } from "postgres";

const API_ROLES = ["anon", "authenticated", "service_role"];

export async function auditSecurity(sql: ISql): Promise<string[]> {
  const problems: string[] = [];

  const schema = await sql`select 1 from pg_namespace where nspname = 'app'`;
  if (schema.length === 0) return ["schema app does not exist"];

  const noRls = await sql<{ relname: string }[]>`
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'app' and c.relkind in ('r', 'p') and not c.relrowsecurity
    order by c.relname
  `;
  for (const { relname } of noRls) problems.push(`app.${relname}: row-level security is off`);

  const policies = await sql<{ tablename: string; policyname: string }[]>`
    select tablename, policyname from pg_policies where schemaname = 'app' order by 1, 2
  `;
  for (const p of policies) problems.push(`app.${p.tablename}: unexpected policy ${p.policyname}`);

  const schemaGrants = await sql<{ grantee: string; privilege_type: string }[]>`
    select case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end as grantee,
           a.privilege_type
    from pg_namespace n, aclexplode(n.nspacl) a
    where n.nspname = 'app' and a.grantee <> n.nspowner
    order by 1, 2
  `;
  for (const g of schemaGrants) problems.push(`schema app: ${g.privilege_type} granted to ${g.grantee}`);

  const objectGrants = await sql<{ relname: string; grantee: string; privilege_type: string }[]>`
    select c.relname,
           case when a.grantee = 0 then 'PUBLIC' else a.grantee::regrole::text end as grantee,
           a.privilege_type
    from pg_class c
      join pg_namespace n on n.oid = c.relnamespace,
      aclexplode(c.relacl) a
    where n.nspname = 'app' and a.grantee <> c.relowner
    order by 1, 2, 3
  `;
  for (const g of objectGrants) {
    problems.push(`app.${g.relname}: ${g.privilege_type} granted to ${g.grantee}`);
  }

  const roles = await sql<{ rolname: string; can_use: boolean }[]>`
    select rolname, has_schema_privilege(oid, 'app', 'USAGE') as can_use
    from pg_roles where rolname = any(${API_ROLES}::text[])
    order by rolname
  `;
  for (const r of roles) if (r.can_use) problems.push(`role ${r.rolname} can use schema app`);

  return problems;
}
