// Fails if a database secret's name, a database table name or a connection string reached the
// browser bundle (.next/static). Run after `next build` (`npm run check` does).
import fs from "node:fs";
import path from "node:path";

const STATIC_DIR = path.join(process.cwd(), ".next", "static");
const FORBIDDEN = [
  "DATABASE_URL",
  "DATABASE_MIGRATION_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "service_role",
  "app.demo_sandboxes",
  "app.sessions",
  "app.users",
  "app.vaccine_verifications",
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "AUTH_TEST_LOGIN_EMAIL",
  "AUTH_TEST_LOGIN_PASSWORD",
  "/auth/v1/",
  "postgres://",
  "postgresql://",
];

function* jsFiles(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* jsFiles(full);
    else if (entry.isFile() && entry.name.endsWith(".js")) yield full;
  }
}

if (!fs.existsSync(STATIC_DIR)) {
  console.error("No .next/static directory: run `npm run build` first.");
  process.exit(1);
}

let files = 0;
const problems = [];
for (const file of jsFiles(STATIC_DIR)) {
  files += 1;
  const text = fs.readFileSync(file, "utf8");
  for (const needle of FORBIDDEN) {
    if (text.includes(needle)) problems.push(`${path.relative(process.cwd(), file)}: contains ${needle}`);
  }
}

if (problems.length > 0) {
  for (const line of problems) console.error(line);
  process.exit(1);
}
console.log(`client bundle clean (${files} files)`);
