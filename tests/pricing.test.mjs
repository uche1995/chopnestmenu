import test from "node:test";
import assert from "node:assert/strict";
import { calculateOrderTotals } from "../src/lib/pricing.ts";

test("matches the specified 13,000 naira meal and packaging calculation", () => {
  const result = calculateOrderTotals([
    { priceMinorUnits: 300_000, quantity: 2, addons: [{ priceMinorUnits: 200_000, quantityPerPortion: 1 }, { priceMinorUnits: 100_000, quantityPerPortion: 1 }] },
  ], [{ priceMinorUnits: 100_000, quantity: 1, calculationType: "per_order" }], 0);
  assert.deepEqual(result, { foodSubtotalMinorUnits: 600_000, addonsSubtotalMinorUnits: 600_000, packagingSubtotalMinorUnits: 100_000, deliveryFeeMinorUnits: 0, knownSubtotalMinorUnits: 1_300_000, totalMinorUnits: 1_300_000 });
});

test("matches the specified 17,400 naira checkout fixture", () => {
  const result = calculateOrderTotals([
    { priceMinorUnits: 300_000, quantity: 2, addons: [{ priceMinorUnits: 200_000, quantityPerPortion: 1 }, { priceMinorUnits: 100_000, quantityPerPortion: 1 }] },
    { priceMinorUnits: 120_000, quantity: 2 },
    { priceMinorUnits: 100_000, quantity: 2 },
  ], [{ priceMinorUnits: 100_000, quantity: 1, calculationType: "per_order" }], 0);
  assert.equal(result.foodSubtotalMinorUnits, 1_040_000);
  assert.equal(result.addonsSubtotalMinorUnits, 600_000);
  assert.equal(result.packagingSubtotalMinorUnits, 100_000);
  assert.equal(result.totalMinorUnits, 1_740_000);
});

test("keeps an unconfigured delivery fee unknown", () => {
  const result = calculateOrderTotals([{ priceMinorUnits: 120_000, quantity: 1 }], [], null);
  assert.equal(result.totalMinorUnits, null);
  assert.equal(result.knownSubtotalMinorUnits, 120_000);
});

test("calculates per-portion packaging across meal quantities", () => {
  const result = calculateOrderTotals([{ priceMinorUnits: 100, quantity: 2 }, { priceMinorUnits: 200, quantity: 1 }], [{ priceMinorUnits: 50, quantity: 1, calculationType: "per_portion" }], 0);
  assert.equal(result.packagingSubtotalMinorUnits, 150);
});

test("rejects floating point money and non-positive quantities", () => {
  assert.throws(() => calculateOrderTotals([{ priceMinorUnits: 1.5, quantity: 1 }], [], 0));
  assert.throws(() => calculateOrderTotals([{ priceMinorUnits: 100, quantity: 0 }], [], 0));
});
