"use server";

import { z } from "zod";
import { getPool } from "@/db/client";
import { requireAdministrator } from "@/lib/permissions";
import { redirect } from "next/navigation";

const settingsSchema = z.object({
  whatsappNumber: z.string().trim().min(8).max(32),
  acceptingOrders: z.boolean(),
  dineInEnabled: z.boolean(),
  takeawayEnabled: z.boolean(),
  deliveryEnabled: z.boolean(),
  tableNumberRequired: z.boolean(),
  deliveryFeeUnknown: z.boolean(),
  deliveryFeeNaira: z.number().int().min(0).max(1_000_000).nullable(),
  deliveryInformation: z.string().trim().max(500),
});

export async function saveOrderSettings(formData: FormData) {
  const administrator = await requireAdministrator();
  const rawNumber = String(formData.get("whatsappNumber") ?? "").trim();
  const numberResult = z.string().regex(/^\+?[\d\s()-]+$/).safeParse(rawNumber);
  const whatsappNumber = numberResult.success ? rawNumber.replace(/[\s()+-]/g, "") : "";
  const feeRaw = String(formData.get("deliveryFeeNaira") ?? "").trim();
  const parsed = settingsSchema.safeParse({
    whatsappNumber, acceptingOrders: formData.has("acceptingOrders"), dineInEnabled: formData.has("dineInEnabled"),
    takeawayEnabled: formData.has("takeawayEnabled"), deliveryEnabled: formData.has("deliveryEnabled"),
    tableNumberRequired: formData.has("tableNumberRequired"), deliveryFeeUnknown: formData.has("deliveryFeeUnknown"),
    deliveryFeeNaira: feeRaw ? Number(feeRaw) : null, deliveryInformation: String(formData.get("deliveryInformation") ?? ""),
  });
  if (!parsed.success || !/^[1-9]\d{7,14}$/.test(whatsappNumber)) redirect("/admin/settings?error=invalid");
  if (parsed.data.acceptingOrders && !parsed.data.dineInEnabled && !parsed.data.takeawayEnabled && !parsed.data.deliveryEnabled) redirect("/admin/settings?error=order-type");
  if (!parsed.data.deliveryFeeUnknown && parsed.data.deliveryEnabled && parsed.data.deliveryFeeNaira === null) redirect("/admin/settings?error=delivery-fee");

  const { rows } = await getPool().query(
    `UPDATE restaurant_settings SET whatsapp_number=$1,accepting_orders=$2,dine_in_enabled=$3,takeaway_enabled=$4,delivery_enabled=$5,
       table_number_required=$6,delivery_fee_unknown=$7,delivery_fee_minor_units=$8,delivery_information=$9,updated_at=NOW() WHERE id=1 RETURNING id`,
    [whatsappNumber, parsed.data.acceptingOrders, parsed.data.dineInEnabled, parsed.data.takeawayEnabled, parsed.data.deliveryEnabled,
      parsed.data.tableNumberRequired, parsed.data.deliveryFeeUnknown, parsed.data.deliveryFeeNaira === null ? null : parsed.data.deliveryFeeNaira * 100, parsed.data.deliveryInformation || null],
  );
  if (!rows[0]) redirect("/admin/settings?error=save");
  await getPool().query("INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,'update_order_settings','restaurant_settings','1',$2::jsonb)",
    [administrator.id, JSON.stringify({ acceptingOrders: parsed.data.acceptingOrders, dineInEnabled: parsed.data.dineInEnabled, takeawayEnabled: parsed.data.takeawayEnabled, deliveryEnabled: parsed.data.deliveryEnabled, deliveryFeeUnknown: parsed.data.deliveryFeeUnknown })]);
  redirect("/admin/settings?saved=1");
}
