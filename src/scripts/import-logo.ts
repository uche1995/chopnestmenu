import { config } from "dotenv";
config({ path: [".env.local", ".env"] });
import { readFile } from "node:fs/promises";
import pg from "pg";
import sharp from "sharp";

const inputPath = process.argv[2];
if (!inputPath) throw new Error("Provide a logo image path: npm run branding:logo -- /path/to/logo.jpeg");
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is required.");
const input = await readFile(inputPath);
const processed = await sharp(input, { limitInputPixels: 40_000_000 }).rotate().trim({ background: "#ffffff", threshold: 12 }).resize({ width: 760, height: 760, fit: "inside", withoutEnlargement: true }).webp({ quality: 88, effort: 6 }).toBuffer({ resolveWithObject: true });
if (processed.info.size > 200_000) throw new Error("Optimized logo exceeds the 200 KB image limit.");
const client = new pg.Client({ connectionString: url, ssl: url.includes("localhost") ? undefined : { rejectUnauthorized: true }, connectionTimeoutMillis: 10_000 });
await client.connect();
try {
  await client.query("BEGIN");
  const existing = await client.query("SELECT id FROM media_assets WHERE file_name='chopnest-brand-logo.webp' FOR UPDATE");
  let id: string;
  if (existing.rowCount) {
    id = existing.rows[0].id as string;
    await client.query("UPDATE media_assets SET mime_type='image/webp',image_data=$1,file_size=$2,width=$3,height=$4,alt_text=$5,visibility='public',updated_at=NOW() WHERE id=$6", [processed.data, processed.info.size, processed.info.width, processed.info.height, "Chopnest Restaurant and Bakery logo", id]);
  } else {
    const result = await client.query("INSERT INTO media_assets(file_name,mime_type,image_data,file_size,width,height,alt_text,visibility) VALUES('chopnest-brand-logo.webp','image/webp',$1,$2,$3,$4,$5,'public') RETURNING id", [processed.data, processed.info.size, processed.info.width, processed.info.height, "Chopnest Restaurant and Bakery logo"]);
    id = result.rows[0].id as string;
  }
  await client.query("UPDATE restaurant_settings SET logo_image_id=$1,updated_at=NOW() WHERE id=1", [id]);
  await client.query("COMMIT");
  console.log(`Logo stored in Neon as optimized WebP (${processed.info.width}x${processed.info.height}, ${processed.info.size} bytes).`);
} catch (error) { await client.query("ROLLBACK"); throw error; }
finally { await client.end(); }
