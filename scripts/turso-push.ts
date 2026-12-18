/**
 * Creates the PageNook schema on a Turso (libSQL) database.
 *   TURSO_DATABASE_URL=libsql://... TURSO_AUTH_TOKEN=... npm run db:turso
 * Then seed it: TURSO_DATABASE_URL=... TURSO_AUTH_TOKEN=... npm run db:seed
 */
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createClient } from "@libsql/client";

if (existsSync(".env")) process.loadEnvFile(".env");
const url = process.env.TURSO_DATABASE_URL;
if (!url) throw new Error("Set TURSO_DATABASE_URL (and TURSO_AUTH_TOKEN).");

const sql = execSync("npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script", { encoding: "utf8" });
const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });

async function main() {
  const existing = await client.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='Book'");
  if (existing.rows.length) {
    console.log("Schema already exists on this database — nothing to do.");
    return;
  }
  const statements = sql.split(/;\s*$/m).map((s) => s.replace(/^--.*$/gm, "").trim()).filter(Boolean);
  await client.batch(statements, "write");
  console.log(`Applied ${statements.length} statements to the Turso database.`);
}
main().finally(() => client.close());
