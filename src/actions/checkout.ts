"use server";

import { createHash, randomInt } from "node:crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { getPool } from "@/db/client";
import { buildWhatsAppOrderMessage, buildWhatsAppUrl, type WhatsAppOrderItem, type WhatsAppPackagingItem } from "@/lib/whatsapp-order";

const checkoutSchema = z.object({
  idempotencyKey: z.uuid(),
  customerName: z.string().trim().min(2).max(120),
  phoneNumber: z.string().trim().max(30).optional().default(""),
  orderType: z.enum(["dine_in", "takeaway", "delivery"]),
  deliveryAddress: z.string().trim().max(300).optional().default(""),
  tableNumber: z.string().trim().max(30).optional().default(""),
  preferredPickupTime: z.string().trim().max(80).optional().default(""),
  generalInstructions: z.string().trim().max(1000).optional().default(""),
  items: z.array(z.object({
    menuItemId: z.uuid(),
    quantity: z.number().int().min(1).max(99),
    quotedPriceMinorUnits: z.number().int().min(0).max(100_000_000),
    specialInstructions: z.string().max(500).optional().default(""),
  })).min(1).max(50),
}).superRefine((input, context) => {
  if (input.orderType === "delivery" && !input.deliveryAddress) context.addIssue({ code: "custom", path: ["deliveryAddress"], message: "Enter a delivery address." });
  if (input.orderType === "dine_in" && !input.tableNumber && process.env.TABLE_NUMBER_REQUIRED === "true") context.addIssue({ code: "custom", path: ["tableNumber"], message: "Enter a table number." });
});

type CheckoutResult =
  | { ok: true; orderReference: string; message: string; whatsappUrl: string | null; deliveryFeeUnknown: boolean }
  | { ok: false; code: string; message: string; changedItems?: { id: string; name: string; priceMinorUnits: number }[] };

function safeFailure(code: string, message: string): CheckoutResult { return { ok: false, code, message }; }

export async function submitWhatsAppOrder(rawInput: unknown): Promise<CheckoutResult> {
  const parsed = checkoutSchema.safeParse(rawInput);
  if (!parsed.success) return safeFailure("invalid_checkout", parsed.error.issues[0]?.message ?? "Check your order details and try again.");
  const input = parsed.data;
  if (new Set(input.items.map((item) => item.menuItemId)).size !== input.items.length) return safeFailure("invalid_checkout", "Remove duplicate item lines and try again.");

  const requestHeaders = await headers();
  const appUrl = process.env.APP_URL;
  const origin = requestHeaders.get("origin");
  try {
    if (!appUrl || !origin || new URL(origin).origin !== new URL(appUrl).origin) return safeFailure("invalid_origin", "This checkout request could not be verified. Refresh the page and try again.");
  } catch { return safeFailure("invalid_origin", "This checkout request could not be verified. Refresh the page and try again."); }

  const db = getPool();
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const settingsResult = await client.query(
      `SELECT restaurant_name,whatsapp_number,accepting_orders,dine_in_enabled,takeaway_enabled,delivery_enabled,delivery_fee_minor_units,delivery_fee_unknown,table_number_required
       FROM restaurant_settings WHERE id=1 FOR SHARE`,
    );
    const settings = settingsResult.rows[0] as {
      restaurant_name: string; whatsapp_number: string | null; accepting_orders: boolean; dine_in_enabled: boolean; takeaway_enabled: boolean; delivery_enabled: boolean;
      delivery_fee_minor_units: number | null; delivery_fee_unknown: boolean; table_number_required: boolean;
    } | undefined;
    const configuredNumber = settings?.whatsapp_number ?? "";
    if (!settings || !/^[1-9]\d{7,14}$/.test(configuredNumber)) { await client.query("ROLLBACK"); return safeFailure("whatsapp_unconfigured", "WhatsApp ordering is not configured yet. Please contact the restaurant directly."); }
    if (!settings.accepting_orders) { await client.query("ROLLBACK"); return safeFailure("orders_paused", "Online ordering is temporarily unavailable. Please try again later."); }
    const enabledOrderTypes = { dine_in: settings.dine_in_enabled, takeaway: settings.takeaway_enabled, delivery: settings.delivery_enabled };
    if (!enabledOrderTypes[input.orderType]) { await client.query("ROLLBACK"); return safeFailure("order_type_disabled", "That order type is not currently available. Choose another option."); }
    if (input.orderType === "dine_in" && settings.table_number_required && !input.tableNumber) { await client.query("ROLLBACK"); return safeFailure("table_required", "Enter your table number to continue."); }

    const requestDigest = createHash("sha256").update(JSON.stringify({ ...input, items: input.items.map(({ menuItemId, quantity, quotedPriceMinorUnits, specialInstructions }) => ({ menuItemId, quantity, quotedPriceMinorUnits, specialInstructions })) })).digest("hex");
    const priorResult = await client.query("SELECT order_reference,request_digest,whatsapp_message FROM orders WHERE idempotency_key=$1", [input.idempotencyKey]);
    if (priorResult.rowCount) {
      const prior = priorResult.rows[0] as { order_reference: string; request_digest: string; whatsapp_message: string };
      await client.query("COMMIT");
      if (prior.request_digest !== requestDigest) return safeFailure("idempotency_conflict", "This checkout was already used for different order details. Refresh the page to start a new checkout.");
      const url = buildWhatsAppUrl(configuredNumber, prior.whatsapp_message);
      return { ok: true, orderReference: prior.order_reference, message: prior.whatsapp_message, whatsappUrl: url.length <= 7000 ? url : null, deliveryFeeUnknown: input.orderType === "delivery" && (settings.delivery_fee_unknown || settings.delivery_fee_minor_units === null) };
    }

    const ids = input.items.map((item) => item.menuItemId);
    const liveResult = await client.query(
      `SELECT i.id,i.name,i.price_minor_units,i.is_available,i.is_listed,i.is_archived,i.requires_admin_review,
              c.name AS category_name,c.is_active AS category_active,c.is_archived AS category_archived,
              parent.is_active AS parent_active,parent.is_archived AS parent_archived,s.name AS section_name,s.is_active AS section_active,s.is_archived AS section_archived
       FROM menu_items i JOIN categories c ON c.id=i.category_id LEFT JOIN categories parent ON parent.id=c.parent_category_id JOIN menu_sections s ON s.id=c.menu_section_id
       WHERE i.id=ANY($1::uuid[]) FOR SHARE OF i,c,s`, [ids],
    );
    const liveItems = new Map((liveResult.rows as {
      id: string; name: string; price_minor_units: number | null; is_available: boolean; is_listed: boolean; is_archived: boolean; requires_admin_review: boolean;
      category_name: string; category_active: boolean; category_archived: boolean; parent_active: boolean | null; parent_archived: boolean | null;
      section_name: string; section_active: boolean; section_archived: boolean;
    }[]).map((item) => [item.id, item]));
    const unavailable = input.items.some(({ menuItemId }) => {
      const item = liveItems.get(menuItemId);
      return !item || item.price_minor_units === null || !item.is_available || !item.is_listed || item.is_archived || item.requires_admin_review || !item.category_active || item.category_archived || !item.section_active || item.section_archived || (item.parent_active === false || item.parent_archived === true);
    });
    if (unavailable) { await client.query("ROLLBACK"); return safeFailure("unavailable_item", "One or more items in your tray are no longer available to order. Review your tray and try again."); }

    const changedItems = input.items.flatMap((line) => {
      const item = liveItems.get(line.menuItemId)!;
      return item.price_minor_units !== line.quotedPriceMinorUnits ? [{ id: item.id, name: item.name, priceMinorUnits: Number(item.price_minor_units) }] : [];
    });
    if (changedItems.length) { await client.query("ROLLBACK"); return { ok: false, code: "quote_changed", message: "Some prices have changed. Confirm the updated prices in your tray before checkout.", changedItems }; }

    const assignedGroupsResult = await client.query(
      `SELECT EXISTS (
         SELECT 1 FROM menu_item_addon_groups x JOIN addon_groups g ON g.id=x.addon_group_id AND g.is_active=true WHERE x.menu_item_id=ANY($1::uuid[]) AND x.is_active=true
         UNION ALL SELECT 1 FROM category_addon_groups x JOIN addon_groups g ON g.id=x.addon_group_id AND g.is_active=true JOIN menu_items i ON i.category_id=x.category_id WHERE i.id=ANY($1::uuid[]) AND x.is_active=true
         UNION ALL SELECT 1 FROM section_addon_groups x JOIN addon_groups g ON g.id=x.addon_group_id AND g.is_active=true JOIN categories c ON c.menu_section_id=x.menu_section_id JOIN menu_items i ON i.category_id=c.id WHERE i.id=ANY($1::uuid[]) AND x.is_active=true
       ) AS has_groups`, [ids],
    );
    if (assignedGroupsResult.rows[0]?.has_groups) { await client.query("ROLLBACK"); return safeFailure("customization_required", "Customization is required for an item in your tray. Please contact the restaurant to place this order."); }

    const requiredPackagingResult = await client.query(
      `SELECT p.id,p.name,p.price_minor_units,p.is_active,p.is_available,r.calculation_type FROM packaging_rules r JOIN packaging_items p ON p.id=r.packaging_item_id
       WHERE r.order_type=$1 AND r.is_active=true AND r.is_required=true ORDER BY p.name FOR SHARE OF p`, [input.orderType],
    );
    const requiredPackaging = requiredPackagingResult.rows as { id: string; name: string; price_minor_units: number; calculation_type: "per_order" | "per_portion"; is_available?: boolean; is_active?: boolean }[];
    if (requiredPackaging.some((item) => item.is_active === false || item.is_available === false)) { await client.query("ROLLBACK"); return safeFailure("packaging_unavailable", "Required packaging is currently unavailable. Please contact the restaurant."); }
    const portions = input.items.reduce((sum, item) => sum + item.quantity, 0);
    const packaging: WhatsAppPackagingItem[] = requiredPackaging.map((item) => ({ name: item.name, quantity: item.calculation_type === "per_portion" ? portions : 1, priceMinorUnits: Number(item.price_minor_units) }));
    const savedItems: WhatsAppOrderItem[] = input.items.map((line) => {
      const item = liveItems.get(line.menuItemId)!;
      return { name: item.name, sectionName: item.section_name, unitPriceMinorUnits: Number(item.price_minor_units), quantity: line.quantity, specialInstructions: line.specialInstructions };
    });
    const foodSubtotal = savedItems.reduce((sum, item) => sum + item.unitPriceMinorUnits * item.quantity, 0);
    const packagingSubtotal = packaging.reduce((sum, item) => sum + item.priceMinorUnits * item.quantity, 0);
    const deliveryFeeUnknown = input.orderType === "delivery" && (settings.delivery_fee_unknown || settings.delivery_fee_minor_units === null);
    const deliveryFee = input.orderType === "delivery" && !deliveryFeeUnknown ? Number(settings.delivery_fee_minor_units) : input.orderType === "delivery" ? null : 0;
    const knownSubtotal = foodSubtotal + packagingSubtotal;
    const total = deliveryFee === null ? knownSubtotal : knownSubtotal + deliveryFee;
    const orderReference = `CN-${randomInt(0, 1_000_000).toString().padStart(6, "0")}`;
    const message = buildWhatsAppOrderMessage({
      restaurantName: settings.restaurant_name, orderReference, customerName: input.customerName, phoneNumber: input.phoneNumber,
      orderType: input.orderType, deliveryAddress: input.deliveryAddress, tableNumber: input.tableNumber, preferredPickupTime: input.preferredPickupTime,
      generalInstructions: input.generalInstructions, items: savedItems, packaging, foodSubtotalMinorUnits: foodSubtotal,
      addonsSubtotalMinorUnits: 0, packagingSubtotalMinorUnits: packagingSubtotal, deliveryFeeMinorUnits: deliveryFee,
      totalMinorUnits: deliveryFee === null ? null : total,
    });
    const orderResult = await client.query(
      `INSERT INTO orders(order_reference,customer_name,phone_number,order_type,delivery_address,table_number,preferred_pickup_time,general_instructions,
       food_subtotal_minor_units,addons_subtotal_minor_units,packaging_subtotal_minor_units,delivery_fee_minor_units,total_minor_units,whatsapp_message,idempotency_key,request_digest)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,0,$10,$11,$12,$13,$14,$15) RETURNING id`,
      [orderReference, input.customerName, input.phoneNumber || null, input.orderType, input.deliveryAddress || null, input.tableNumber || null, input.preferredPickupTime || null, input.generalInstructions || null,
       foodSubtotal, packagingSubtotal, deliveryFee, total, message, input.idempotencyKey, requestDigest],
    );
    const orderId = orderResult.rows[0].id as string;
    for (const line of input.items) {
      const item = liveItems.get(line.menuItemId)!;
      const inserted = await client.query(
        `INSERT INTO order_items(order_id,menu_item_id,product_name_snapshot,menu_section_snapshot,category_name_snapshot,unit_price_snapshot,quantity,special_instructions,subtotal_minor_units)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
        [orderId, item.id, item.name, item.section_name, item.category_name, Number(item.price_minor_units), line.quantity, line.specialInstructions || null, Number(item.price_minor_units) * line.quantity],
      );
      void inserted;
    }
    for (const item of requiredPackaging) {
      const quantity = item.calculation_type === "per_portion" ? portions : 1;
      await client.query("INSERT INTO order_packaging(order_id,packaging_item_id,packaging_name_snapshot,unit_price_snapshot,quantity,subtotal_minor_units) VALUES($1,$2,$3,$4,$5,$6)", [orderId, item.id, item.name, Number(item.price_minor_units), quantity, Number(item.price_minor_units) * quantity]);
    }
    await client.query("COMMIT");
    const url = buildWhatsAppUrl(configuredNumber, message);
    return { ok: true, orderReference, message, whatsappUrl: url.length <= 7000 ? url : null, deliveryFeeUnknown };
  } catch {
    try { await client.query("ROLLBACK"); } catch { /* The transaction may already be closed. */ }
    return safeFailure("checkout_failed", "We could not prepare your order. Your Food Tray is still saved; please try again.");
  } finally { client.release(); }
}
