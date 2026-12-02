// npm run db:seed
// Writes the demo salon and its sample cards as shared rows (idempotent; sandboxes untouched).
import { seedDemo } from "../../src/server/repos/postgres/seed";
import { errorMessage, loadLocalEnv, openScriptDb } from "./lib/connect";

async function main(): Promise<number> {
  loadLocalEnv();
  const { sql, target } = openScriptDb();
  console.log(`target ${target}`);
  try {
    const result = await seedDemo(sql);
    console.log(`seeded ${result.salon} salon, ${result.intakes} intakes`);
    return 0;
  } catch (err) {
    console.error(errorMessage(err));
    return 1;
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().then((code) => process.exit(code));
