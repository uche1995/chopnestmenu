import { config } from "dotenv";
config({ path: [".env.local", ".env"] });
import { readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import sharp from "sharp";

type CsvRow = Record<string, string>;
function parseCsv(input: string): CsvRow[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted && char === '"' && input[i + 1] === '"') { cell += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && input[i + 1] === "\n") i++;
      row.push(cell); if (row.some(Boolean)) rows.push(row); row = []; cell = "";
    } else cell += char;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const headers = rows.shift();
  if (!headers?.length) throw new Error("menu-seed.csv has invalid headers.");
  return rows.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
}

const directory = process.argv[2];
if (!directory) throw new Error("Provide a directory with one image per menu seed key: npm run db:seed-images -- /path/to/menu-images");
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");
const csv = await readFile("menu-seed.csv", "utf8");
const menuRows = parseCsv(csv).filter((row) => !row.seed_key.startsWith("packaging-"));
if (menuRows.length !== 147) throw new Error(`Expected 147 menu rows, found ${menuRows.length}.`);

const images = [];
const missing: string[] = [];
for (const item of menuRows) {
  let sourcePath: string | undefined;
  for (const extension of [".jpg", ".jpeg", ".png", ".webp"]) {
    const candidate = path.join(directory, `${item.seed_key}${extension}`);
    try { await readFile(candidate); sourcePath = candidate; break; } catch { /* Try the next supported extension. */ }
  }
  if (!sourcePath) { missing.push(item.seed_key); continue; }
  const input = await readFile(sourcePath);
  let optimized: Buffer | undefined;
  for (const size of [800, 720, 640]) {
    for (const quality of [78, 68, 58, 48]) {
      const candidate = await sharp(input, { limitInputPixels: 25_000_000, failOn: "error", animated: false })
        .rotate().resize(size, size, { fit: "inside", withoutEnlargement: true }).webp({ quality, effort: 5 }).toBuffer();
      if (candidate.byteLength <= 200_000) { optimized = candidate; break; }
    }
    if (optimized) break;
  }
  if (!optimized) throw new Error(`Could not optimize ${item.seed_key} within the 200 KB limit.`);
  const metadata = await sharp(optimized).metadata();
  if (!metadata.width || !metadata.height) throw new Error(`Could not read processed dimensions for ${item.seed_key}.`);
  images.push({ row: item, fileName: `chopnest-menu-${item.seed_key}.webp`, data: optimized, width: metadata.width, height: metadata.height });
}
if (missing.length) throw new Error(`No image supplied for ${missing.length} menu entries. First missing keys: ${missing.slice(0, 8).join(", ")}`);

const client = new pg.Client({ connectionString: databaseUrl, ssl: databaseUrl.includes("localhost") ? undefined : { rejectUnauthorized: true }, connectionTimeoutMillis: 10_000 });
await client.connect();
try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(hashtext('chopnest-menu-image-seed'))");
  const linked: { seedKey: string; id: string; alt: string }[] = [];
  for (let start = 0; start < images.length; start += 12) {
    const batch = images.slice(start, start + 12);
    const values: unknown[] = [];
    const tuples = batch.map((image, index) => {
      const offset = index * 8;
      values.push(image.fileName, "image/webp", `\\x${image.data.toString("hex")}`, image.data.byteLength, image.width, image.height, `${image.row.name} — ${image.row.category}, ${image.row.section}`, "public");
      return `($${offset + 1},$${offset + 2},$${offset + 3},$${offset + 4},$${offset + 5},$${offset + 6},$${offset + 7},$${offset + 8})`;
    });
    const result = await client.query(
      `WITH input(file_name,mime_type,image_data,file_size,width,height,alt_text,visibility) AS (VALUES ${tuples.join(",")}),
       updated AS (UPDATE media_assets AS media SET mime_type=input.mime_type,image_data=input.image_data::bytea,file_size=input.file_size::integer,width=input.width::integer,height=input.height::integer,alt_text=input.alt_text,visibility=input.visibility,updated_at=NOW() FROM input WHERE media.file_name=input.file_name RETURNING media.id,media.file_name),
       inserted AS (INSERT INTO media_assets(file_name,mime_type,image_data,file_size,width,height,alt_text,visibility) SELECT input.file_name,input.mime_type,input.image_data::bytea,input.file_size::integer,input.width::integer,input.height::integer,input.alt_text,input.visibility FROM input WHERE NOT EXISTS (SELECT 1 FROM media_assets AS media WHERE media.file_name=input.file_name) RETURNING id,file_name)
       SELECT id,file_name FROM updated UNION ALL SELECT id,file_name FROM inserted`, values,
    );
    const ids = new Map((result.rows as { id: string; file_name: string }[]).map((entry) => [entry.file_name, entry.id]));
    for (const image of batch) {
      const id = ids.get(image.fileName);
      if (!id) throw new Error(`Failed storing image for ${image.row.seed_key}.`);
      linked.push({ seedKey: image.row.seed_key, id, alt: `${image.row.name} — ${image.row.category}, ${image.row.section}` });
    }
  }
  for (let start = 0; start < linked.length; start += 50) {
    const batch = linked.slice(start, start + 50);
    const result = await client.query(
      "UPDATE menu_items AS item SET image_id=link.id::uuid,image_alt_text=link.alt FROM unnest($1::text[],$2::text[],$3::text[]) AS link(seed_key,id,alt) WHERE item.seed_key=link.seed_key",
      [batch.map((entry) => entry.seedKey), batch.map((entry) => entry.id), batch.map((entry) => entry.alt)],
    );
    if (result.rowCount !== batch.length) throw new Error(`Linked ${result.rowCount} of ${batch.length} menu image references.`);
  }
  await client.query("COMMIT");
  console.log(`Seeded and linked images for ${linked.length} menu entries. Every optimized WebP is stored in Neon BYTEA (maximum 200 KB each).`);
} catch (error) { await client.query("ROLLBACK"); throw error; }
finally { await client.end(); }
