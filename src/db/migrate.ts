import { config } from "dotenv";
config({ path: [".env.local", ".env"] });
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required. Configure a dedicated non-production database before migrating.");

const client = new pg.Client({ connectionString: url, ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: true }, connectionTimeoutMillis: 10_000 });
await client.connect();
try {
  await client.query("CREATE TABLE IF NOT EXISTS _chopnest_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const files = (await readdir(join(process.cwd(), "src/db/migrations"))).filter((file) => file.endsWith(".sql")).sort();
  for (const name of files) {
    await client.query("BEGIN");
    try {
      await client.query("SELECT pg_advisory_xact_lock(hashtext('chopnest-schema-migrations'))");
      const { rows } = await client.query("SELECT 1 FROM _chopnest_migrations WHERE name = $1", [name]);
      if (rows.length === 0) {
        const sql = await readFile(join(process.cwd(), "src/db/migrations", name), "utf8");
        await client.query(sql);
        await client.query("INSERT INTO _chopnest_migrations(name) VALUES($1)", [name]);
        console.log(`Applied ${name}`);
      } else console.log(`${name} already applied`);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
  }
} finally { await client.end(); }
