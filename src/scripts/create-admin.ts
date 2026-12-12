import { config } from "dotenv";
config({ path: [".env.local", ".env"] });
import pg from "pg";
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required.");
if (!stdin.isTTY || !stdout.isTTY) throw new Error("Run admin:create from an interactive terminal so the password can be entered securely.");
const input = createInterface({ input: stdin, output: stdout });
const name = (await input.question("Administrator name: ")).trim();
const email = (await input.question("Administrator email: ")).trim().toLowerCase();
input.close();

function readMasked(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    stdout.write(prompt);
    let value = "";
    const wasRaw = stdin.isRaw;
    stdin.setRawMode(true); stdin.resume();
    const onData = (chunk: Buffer) => {
      for (const char of chunk.toString("utf8")) {
        if (char === "\u0003") { cleanup(); reject(new Error("Cancelled.")); return; }
        if (char === "\r" || char === "\n") { cleanup(); stdout.write("\n"); resolve(value); return; }
        if (char === "\u007f" || char === "\b") { value = value.slice(0, -1); continue; }
        if (char >= " " && char <= "~") value += char;
      }
    };
    const cleanup = () => { stdin.off("data", onData); stdin.setRawMode(Boolean(wasRaw)); };
    stdin.on("data", onData);
  });
}

if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid name and email address.");
const password = await readMasked("Password (minimum 12 characters): ");
const confirmation = await readMasked("Confirm password: ");
if (password.length < 12 || password !== confirmation) throw new Error("Passwords must match and contain at least 12 characters.");
const client = new pg.Client({ connectionString: url, ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: true } });
await client.connect();
try {
  const hash = await bcrypt.hash(password, 12);
  const result = await client.query(
    "INSERT INTO users(name,email,password_hash,role,is_active) VALUES($1,$2,$3,'admin',true) ON CONFLICT(email) DO NOTHING RETURNING id",
    [name, email, hash],
  );
  if (result.rowCount !== 1) throw new Error("An account with that email already exists; no existing account was changed.");
  console.log("Administrator account provisioned.");
} finally { await client.end(); }
