export type WhatsAppAddon = { name: string; quantityPerPortion: number; priceMinorUnits: number };
export type WhatsAppOrderItem = {
  name: string;
  sectionName: string;
  unitPriceMinorUnits: number;
  quantity: number;
  specialInstructions?: string | null;
  addons?: WhatsAppAddon[];
};
export type WhatsAppPackagingItem = { name: string; quantity: number; priceMinorUnits: number };
export type WhatsAppOrderMessageInput = {
  restaurantName: string;
  orderReference: string;
  customerName: string;
  phoneNumber?: string | null;
  orderType: "dine_in" | "takeaway" | "delivery";
  deliveryAddress?: string | null;
  tableNumber?: string | null;
  preferredPickupTime?: string | null;
  generalInstructions?: string | null;
  items: WhatsAppOrderItem[];
  packaging: WhatsAppPackagingItem[];
  foodSubtotalMinorUnits: number;
  addonsSubtotalMinorUnits: number;
  packagingSubtotalMinorUnits: number;
  deliveryFeeMinorUnits: number | null;
  totalMinorUnits: number | null;
};

export type WhatsAppTrayLine = { name: string; sectionName: string; unitPriceMinorUnits: number; quantity: number; specialInstructions?: string | null };

/** A lightweight message that lets restaurant staff collect order details in WhatsApp. */
export function buildWhatsAppTrayMessage(items: WhatsAppTrayLine[], subtotalMinorUnits: number) {
  const lines = ["Hello Chopnest! I'd like to order:", ""];
  items.forEach((item, index) => {
    lines.push(`${index + 1}. ${clean(item.name)} × ${item.quantity} — ${naira(item.unitPriceMinorUnits * item.quantity)}`);
    lines.push(`   ${clean(item.sectionName)}${clean(item.specialInstructions) ? ` | Instructions: ${clean(item.specialInstructions)}` : ""}`);
  });
  lines.push("", `Tray subtotal: ${naira(subtotalMinorUnits)}`, "Please confirm availability and current prices, then help me with the order details. Thank you!");
  return lines.join("\n");
}

const naira = (minorUnits: number) => new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(minorUnits / 100);
const clean = (value?: string | null) => value?.trim().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "") ?? "";
const orderTypeLabel = (type: WhatsAppOrderMessageInput["orderType"]) => ({ dine_in: "Dine-in", takeaway: "Takeaway", delivery: "Delivery" })[type];

export function buildWhatsAppOrderMessage(input: WhatsAppOrderMessageInput) {
  const lines = [
    `*${clean(input.restaurantName).toUpperCase()}*`, "", "*NEW FOOD ORDER*",
    `*Order Reference:* ${clean(input.orderReference)}`,
    `*Customer:* ${clean(input.customerName)}`,
    ...(clean(input.phoneNumber) ? [`*Phone:* ${clean(input.phoneNumber)}`] : []),
    `*Order Type:* ${orderTypeLabel(input.orderType)}`,
    ...(input.orderType === "delivery" && clean(input.deliveryAddress) ? [`*Delivery Address:* ${clean(input.deliveryAddress)}`] : []),
    ...(clean(input.tableNumber) ? [`*Table Number:* ${clean(input.tableNumber)}`] : []),
    ...(clean(input.preferredPickupTime) ? [`*Preferred Pickup Time:* ${clean(input.preferredPickupTime)}`] : []),
    "━━━━━━━━━━━━━━━━", "*ORDER DETAILS*",
  ];
  input.items.forEach((item, index) => {
    const addonsSubtotal = (item.addons ?? []).reduce((sum, addon) => sum + addon.priceMinorUnits * addon.quantityPerPortion, 0);
    const itemSubtotal = (item.unitPriceMinorUnits + addonsSubtotal) * item.quantity;
    lines.push(`*${index + 1}. ${clean(item.name)} × ${item.quantity}*`, `Menu: ${clean(item.sectionName)}`, `Unit Price: ${naira(item.unitPriceMinorUnits)}`);
    if (item.addons?.length) {
      lines.push("*Add-ons per portion:*");
      item.addons.forEach((addon) => lines.push(`• ${clean(addon.name)} × ${addon.quantityPerPortion} — ${naira(addon.priceMinorUnits)}`));
    }
    if (clean(item.specialInstructions)) lines.push(`*Special Instructions:* ${clean(item.specialInstructions)}`);
    lines.push(`*Item Subtotal:* ${naira(itemSubtotal)}`, "");
  });
  if (input.packaging.length) {
    lines.push("━━━━━━━━━━━━━━━━", "*PACKAGING*");
    input.packaging.forEach((item) => lines.push(`${clean(item.name)} × ${item.quantity} — ${naira(item.priceMinorUnits)}`));
    lines.push("");
  }
  lines.push("━━━━━━━━━━━━━━━━", "*ORDER SUMMARY*", `Food and Drinks: ${naira(input.foodSubtotalMinorUnits)}`, `Add-ons: ${naira(input.addonsSubtotalMinorUnits)}`, `Packaging: ${naira(input.packagingSubtotalMinorUnits)}`);
  if (input.orderType === "delivery") lines.push(input.deliveryFeeMinorUnits === null ? "Delivery Fee: To be confirmed by the restaurant" : `Delivery Fee: ${naira(input.deliveryFeeMinorUnits)}`);
  lines.push(input.totalMinorUnits === null ? `*KNOWN SUBTOTAL: ${naira(input.foodSubtotalMinorUnits + input.addonsSubtotalMinorUnits + input.packagingSubtotalMinorUnits)}*` : `*GRAND TOTAL: ${naira(input.totalMinorUnits)}*`);
  if (clean(input.generalInstructions)) lines.push("", "*Additional Instructions:*", clean(input.generalInstructions));
  lines.push("", "Kindly confirm my order, payment details and estimated preparation time.", "Thank you.");
  return lines.join("\n");
}

export function buildWhatsAppUrl(whatsappNumber: string, message: string) {
  if (!/^[1-9]\d{7,14}$/.test(whatsappNumber)) throw new Error("WhatsApp number must use international digits only, including country code.");
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}
