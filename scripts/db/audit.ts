// npm run db:audit
// Checks that the app schema is unreachable for everyone but its owner (see lib/audit.ts).
import { auditSecurity } from "./lib/audit";
import { errorMessage, loadLocalEnv, openScriptDb } from "./lib/connect";

async function main(): Promise<number> {
  loadLocalEnv();
  const { sql, target } = openScriptDb();
  console.log(`target ${target}`);
  try {
    const problems = await auditSecurity(sql);
    for (const problem of problems) console.error(`problem: ${problem}`);
    if (problems.length > 0) return 1;
    console.log("audit passed");
    return 0;
  } catch (err) {
    console.error(errorMessage(err));
    return 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().then((code) => process.exit(code));
