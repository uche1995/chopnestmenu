import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const csv = await readFile(new URL("../menu-seed.csv", import.meta.url), "utf8");
const rows = csv.trimEnd().split(/\r?\n/).slice(1).map((line) => line.split(","));
const menuRows = rows.filter((row) => !row[0].startsWith("packaging-"));

test("each authoritative menu row has an optimized WebP image seed asset", async () => {
  assert.equal(menuRows.length, 147);
  for (const [seedKey, , , name] of menuRows) {
    const file = new URL(`../seed/menu-images/${seedKey}.webp`, import.meta.url);
    const [metadata, details] = await Promise.all([sharp(fileURLToPath(file)).metadata(), stat(file)]);
    assert.equal(metadata.format, "webp", `${name} (${seedKey}) should be WebP`);
    assert.ok(metadata.width && metadata.height, `${name} (${seedKey}) should have valid dimensions`);
    assert.ok(details.size <= 200_000, `${name} (${seedKey}) should be no larger than 200 KB`);
  }
});
