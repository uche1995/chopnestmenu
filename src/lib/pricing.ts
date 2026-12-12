export type PricedAddon = { priceMinorUnits: number; quantityPerPortion: number };
export type PricedFoodLine = { priceMinorUnits: number; quantity: number; addons?: PricedAddon[] };
export type PricedPackagingLine = { priceMinorUnits: number; quantity: number; calculationType: "per_order" | "per_portion" };

function assertInteger(value: number, label: string, minimum = 0) {
  if (!Number.isSafeInteger(value) || value < minimum) throw new Error(`${label} must be a safe integer of at least ${minimum}.`);
}

export function calculateOrderTotals(foodLines: PricedFoodLine[], packagingLines: PricedPackagingLine[], deliveryFeeMinorUnits: number | null) {
  if (!foodLines.length) throw new Error("An order must include at least one food item.");
  if (deliveryFeeMinorUnits !== null) assertInteger(deliveryFeeMinorUnits, "Delivery fee");
  let foodSubtotalMinorUnits = 0;
  let addonsSubtotalMinorUnits = 0;
  for (const line of foodLines) {
    assertInteger(line.priceMinorUnits, "Item price"); assertInteger(line.quantity, "Item quantity", 1);
    foodSubtotalMinorUnits += line.priceMinorUnits * line.quantity;
    for (const addon of line.addons ?? []) {
      assertInteger(addon.priceMinorUnits, "Add-on price"); assertInteger(addon.quantityPerPortion, "Add-on quantity", 1);
      addonsSubtotalMinorUnits += addon.priceMinorUnits * addon.quantityPerPortion * line.quantity;
    }
  }
  let packagingSubtotalMinorUnits = 0;
  const portionCount = foodLines.reduce((sum, line) => sum + line.quantity, 0);
  for (const line of packagingLines) {
    assertInteger(line.priceMinorUnits, "Packaging price"); assertInteger(line.quantity, "Packaging quantity", 1);
    const quantity = line.calculationType === "per_portion" ? line.quantity * portionCount : line.quantity;
    packagingSubtotalMinorUnits += line.priceMinorUnits * quantity;
  }
  const knownSubtotalMinorUnits = foodSubtotalMinorUnits + addonsSubtotalMinorUnits + packagingSubtotalMinorUnits;
  for (const value of [foodSubtotalMinorUnits, addonsSubtotalMinorUnits, packagingSubtotalMinorUnits, knownSubtotalMinorUnits]) assertInteger(value, "Order total");
  return {
    foodSubtotalMinorUnits,
    addonsSubtotalMinorUnits,
    packagingSubtotalMinorUnits,
    deliveryFeeMinorUnits,
    knownSubtotalMinorUnits,
    totalMinorUnits: deliveryFeeMinorUnits === null ? null : knownSubtotalMinorUnits + deliveryFeeMinorUnits,
  };
}
