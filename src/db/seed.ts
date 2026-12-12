import { config } from "dotenv";
config({ path: [".env.local", ".env"] });
import { readFile } from "node:fs/promises";
import pg from "pg";

type Row = Record<string, string>;

function parseCsv(input: string): Row[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted && c === '"' && input[i + 1] === '"') { cell += '"'; i++; }
    else if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((c === "\n" || c === "\r") && !quoted) {
      if (c === "\r" && input[i + 1] === "\n") i++;
      row.push(cell); if (row.some(Boolean)) rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const headers = rows.shift();
  if (!headers?.length || headers.some((header) => !header)) throw new Error("menu-seed.csv has invalid headers");
  return rows.map((values) => Object.fromEntries(headers.map((header, i) => [header, values[i] ?? ""])));
}

const slug = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) throw new Error("DATABASE_URL is required. Configure a dedicated non-production database before seeding.");
const csv = await readFile("menu-seed.csv", "utf8");
const records = parseCsv(csv);
const products = records.filter((r) => r.seed_key.startsWith("packaging-" ) === false);
const packages = records.filter((r) => r.seed_key.startsWith("packaging-"));
if (products.length !== 147 || packages.length !== 3) throw new Error(`Seed reconciliation failed: expected 147 menu rows + 3 packaging rows, found ${products.length} + ${packages.length}`);

const client = new pg.Client({ connectionString: dbUrl, ssl: dbUrl.includes("localhost") ? undefined : { rejectUnauthorized: true }, connectionTimeoutMillis: 10_000 });
await client.connect();
try {
  await client.query("BEGIN");
  const sections = new Map<string, string>();
  const categories = new Map<string, string>();
  for (const sectionName of [...new Set(products.map((r) => r.section))]) {
    const key = slug(sectionName);
    const { rows } = await client.query(
      "INSERT INTO menu_sections(seed_key,name,slug,display_order,is_active) VALUES($1,$2,$3,$4,true) ON CONFLICT(seed_key) DO UPDATE SET seed_key=EXCLUDED.seed_key RETURNING id",
      [`section-${key}`, sectionName, key, [...new Set(products.map((r) => r.section))].indexOf(sectionName) + 1],
    );
    sections.set(sectionName, rows[0].id as string);
  }
  for (const record of products) {
    const categoryKey = `${slug(record.section)}-${slug(record.category)}`;
    if (!categories.has(categoryKey)) {
      const { rows } = await client.query(
        "INSERT INTO categories(seed_key,menu_section_id,name,slug,display_order,is_active) VALUES($1,$2,$3,$4,$5,true) ON CONFLICT(seed_key) DO UPDATE SET seed_key=EXCLUDED.seed_key RETURNING id",
        [`category-${categoryKey}`, sections.get(record.section), record.category, slug(record.category), Number(record.display_order)],
      );
      categories.set(categoryKey, rows[0].id as string);
    }
    await client.query(
      `INSERT INTO menu_items(category_id,seed_key,name,slug,price_minor_units,is_listed,is_available,requires_admin_review,internal_notes,display_order)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(seed_key) DO NOTHING`,
      [categories.get(categoryKey), record.seed_key, record.name, slug(record.name), record.price_minor_units ? Number(record.price_minor_units) : null,
       record.is_listed === "true", record.is_available === "true", record.requires_admin_review === "true", record.internal_notes || null, Number(record.display_order)],
    );
  }
  for (const record of packages) {
    await client.query(
      `INSERT INTO packaging_items(seed_key,name,price_minor_units,is_available,is_active,requires_admin_review)
       VALUES($1,$2,$3,$4,false,$5) ON CONFLICT(seed_key) DO NOTHING`,
      [record.seed_key, record.name, Number(record.price_minor_units), record.is_available === "true", record.requires_admin_review === "true"],
    );
  }
  const draftGroups = [
    { key: "regulars-protein-options", name: "Regulars Protein Options", options: ["regulars-regular-meals-proteins-crispy-chicken", "regulars-regular-meals-proteins-chicken-nugget", "regulars-regular-meals-proteins-suya-chicken", "regulars-regular-meals-proteins-peppered-beef", "regulars-regular-meals-proteins-peppered-goat-meat", "regulars-regular-meals-proteins-peppered-turkey"] },
    { key: "regulars-sides", name: "Regulars Sides", options: ["regulars-sides-extras-coleslaw", "regulars-sides-extras-egg-sauce"] },
    { key: "restaurant-protein-options", name: "Restaurant Protein Options", options: ["restaurant-menu-proteins-menu-chicken-kebab", "restaurant-menu-proteins-menu-beef-kebab", "restaurant-menu-proteins-menu-bbq-chicken", "restaurant-menu-proteins-menu-peppered-beef", "restaurant-menu-proteins-menu-peppered-goat-meat", "restaurant-menu-proteins-menu-peppered-turkey", "restaurant-menu-proteins-grills-fish"] },
    { key: "restaurant-sides", name: "Restaurant Sides", options: ["restaurant-menu-sides-extras-chips", "restaurant-menu-sides-extras-fruit-salad", "restaurant-menu-sides-extras-egg-sauce", "restaurant-menu-sides-extras-coleslaw"] },
    { key: "drinks", name: "Drinks", options: ["drinks-water-bottled-water", "drinks-canned-soft-drinks-coke", "drinks-canned-soft-drinks-fanta", "drinks-canned-soft-drinks-canned-malt", "drinks-canned-soft-drinks-canned-coke", "drinks-canned-soft-drinks-canned-fanta", "drinks-soft-drinks-dairy-small-hollandia", "drinks-soft-drinks-dairy-small-exotic"] },
  ];
  for (const group of draftGroups) {
    const { rows } = await client.query(
      "INSERT INTO addon_groups(seed_key,name,is_active) VALUES($1,$2,false) ON CONFLICT(seed_key) DO UPDATE SET seed_key=EXCLUDED.seed_key RETURNING id",
      [`addon-group-${group.key}`, group.name],
    );
    for (const [index, itemKey] of group.options.entries()) {
      const { rows: itemRows } = await client.query("SELECT id,name FROM menu_items WHERE seed_key=$1", [itemKey]);
      if (!itemRows[0]) throw new Error(`Missing linked menu item for add-on draft: ${itemKey}`);
      const { rows: addonRows } = await client.query(
        `INSERT INTO addons(seed_key,linked_menu_item_id,name,is_available,is_active,display_order)
         VALUES($1,$2,$3,true,false,$4) ON CONFLICT(seed_key) DO UPDATE SET seed_key=EXCLUDED.seed_key RETURNING id`,
        [`addon-option-${itemKey}`, itemRows[0].id, itemRows[0].name, index + 1],
      );
      await client.query(
        "INSERT INTO addon_group_items(addon_group_id,addon_id,display_order) VALUES($1,$2,$3) ON CONFLICT(addon_group_id,addon_id) DO NOTHING",
        [rows[0].id, addonRows[0].id, index + 1],
      );
    }
  }
  await client.query("COMMIT");
  console.log(`Seeded ${products.length} menu rows, ${packages.length} packaging rows and ${draftGroups.length} inactive add-on group drafts (insert-only).`);
} catch (error) { await client.query("ROLLBACK"); throw error; }
finally { await client.end(); }
