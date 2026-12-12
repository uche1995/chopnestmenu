import { defineConfig } from "drizzle-kit";
import { config } from "dotenv";
config({ path: [".env.local", ".env"] });

if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required for Drizzle commands.");

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./src/db/migrations",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL },
  strict: true,
  verbose: true,
});
