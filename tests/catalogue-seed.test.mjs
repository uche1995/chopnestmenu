import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

function parseCsv(source) {
  const records = [];
  let record = [], field = "", quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted && char === '"' && source[i + 1] === '"') { field += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { record.push(field); field = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      record.push(field); if (record.some(Boolean)) records.push(record); record = []; field = "";
    } else field += char;
  }
  if (field || record.length) { record.push(field); records.push(record); }
  const headers = records.shift();
  return records.map((values) => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])));
}

const source = await readFile(new URL("../menu-seed.csv", import.meta.url), "utf8");
const rows = parseCsv(source);
const menuRows = rows.filter((row) => !row.seed_key.startsWith("packaging-"));
const packagingRows = rows.filter((row) => row.seed_key.startsWith("packaging-"));

test("authoritative seed contains 147 menu rows and 3 packaging rows", () => {
  assert.equal(menuRows.length, 147);
  assert.equal(packagingRows.length, 3);
});

test("four pending prices remain empty rather than zero", () => {
  const pending = menuRows.filter((row) => !row.price_minor_units);
  assert.deepEqual(pending.map((row) => row.name).sort(), ["Akara", "Gizzard", "Snail", "Warm Chicken Salad"].sort());
  assert.ok(pending.every((row) => row.is_listed === "false" && row.is_available === "false"));
});

test("on-hold Fish in Hot Plate stays listed but unavailable", () => {
  const fish = menuRows.find((row) => row.name === "Fish in Hot Plate");
  assert.ok(fish);
  assert.equal(fish.is_listed, "true");
  assert.equal(fish.is_available, "false");
  assert.equal(fish.internal_notes, "on_hold");
});

test("review entries remain unpublished and flagged", () => {
  const review = menuRows.filter((row) => row.requires_admin_review === "true");
  assert.equal(review.length, 10);
  assert.ok(review.every((row) => row.is_listed === "false" && row.is_available === "false"));
});

test("same product names in separate sections retain distinct seed identities", () => {
  const jollof = menuRows.filter((row) => row.name === "Jollof Rice");
  assert.equal(jollof.length, 2);
  assert.equal(new Set(jollof.map((row) => row.seed_key)).size, 2);
  assert.equal(new Set(jollof.map((row) => row.price_minor_units)).size, 2);
});

test("priced rows store integer kobo matching naira values", () => {
  for (const row of [...menuRows, ...packagingRows]) {
    if (!row.price_naira) continue;
    assert.match(row.price_minor_units, /^\d+$/);
    assert.equal(Number(row.price_minor_units), Number(row.price_naira) * 100, row.seed_key);
  }
});
