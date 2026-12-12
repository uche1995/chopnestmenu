import "server-only";
import { Pool } from "pg";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "@/db/schema";

const globalForPg = globalThis as typeof globalThis & { chopnestPool?: Pool };
export function getPool() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for database operations.");
  if (!globalForPg.chopnestPool) {
    const url = process.env.DATABASE_URL;
    globalForPg.chopnestPool = new Pool({
      connectionString: url,
      ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: true },
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }
  return globalForPg.chopnestPool;
}

let database: NodePgDatabase<typeof schema> | undefined;
export function getDb() {
  database ??= drizzle({ client: getPool(), schema });
  return database;
}
