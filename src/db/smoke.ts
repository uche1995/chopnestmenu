import { config } from "dotenv";
config({ path: [".env.local", ".env"] });
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required for the database smoke check.");
if (process.env.NODE_ENV === "production") throw new Error("Database smoke checks are forbidden in production.");
const databaseName = new URL(url).pathname.slice(1);
if (!/(?:^|[_-])(?:test|dev)(?:$|[_-])/i.test(databaseName)) {
  throw new Error("Refusing to run: the database name must include a clear _test or _dev suffix/prefix for isolation.");
}

const client = new pg.Client({ connectionString: url, ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: true }, connectionTimeoutMillis: 10_000 });
await client.connect();
try {
  await client.query("CREATE TEMP TABLE chopnest_binary_smoke (id integer PRIMARY KEY, payload bytea NOT NULL) ON COMMIT PRESERVE ROWS");
  const expected = Buffer.from([0, 1, 2, 127, 128, 255]);
  await client.query("BEGIN");
  await client.query("INSERT INTO chopnest_binary_smoke(id,payload) VALUES(1,$1)", [expected]);
  const result = await client.query("SELECT payload FROM chopnest_binary_smoke WHERE id=1");
  if (!Buffer.isBuffer(result.rows[0]?.payload) || !result.rows[0].payload.equals(expected)) throw new Error("BYTEA round-trip did not preserve binary values.");
  await client.query("COMMIT");
  await client.query("BEGIN");
  await client.query("INSERT INTO chopnest_binary_smoke(id,payload) VALUES(2,$1)", [expected]);
  await client.query("ROLLBACK");
  const rollback = await client.query("SELECT count(*)::int AS count FROM chopnest_binary_smoke WHERE id=2");
  if (rollback.rows[0]?.count !== 0) throw new Error("Transaction rollback check failed.");
  console.log("BYTEA round-trip and transaction rollback checks passed on an isolated test/dev database.");
} finally { await client.end(); }
