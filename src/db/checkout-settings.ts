import "server-only";
import { getPool } from "@/db/client";

export type OrderType = "dine_in" | "takeaway" | "delivery";
export type PublicCheckoutSettings = {
  canOrder: boolean;
  whatsappNumber: string | null;
  orderTypes: OrderType[];
  tableNumberRequired: boolean;
  deliveryFeeUnknown: boolean;
  deliveryFeeMinorUnits: number | null;
  deliveryInformation: string | null;
  unavailableMessage: string;
};

export async function getPublicCheckoutSettings(): Promise<PublicCheckoutSettings> {
  const { rows } = await getPool().query(
    "SELECT whatsapp_number,accepting_orders,dine_in_enabled,takeaway_enabled,delivery_enabled,table_number_required,delivery_fee_minor_units,delivery_fee_unknown,delivery_information FROM restaurant_settings WHERE id=1",
  );
  const settings = rows[0] as {
    whatsapp_number: string | null; accepting_orders: boolean; dine_in_enabled: boolean; takeaway_enabled: boolean; delivery_enabled: boolean;
    table_number_required: boolean; delivery_fee_minor_units: number | null; delivery_fee_unknown: boolean; delivery_information: string | null;
  } | undefined;
  const orderTypes: OrderType[] = [];
  if (settings?.dine_in_enabled) orderTypes.push("dine_in");
  if (settings?.takeaway_enabled) orderTypes.push("takeaway");
  if (settings?.delivery_enabled) orderTypes.push("delivery");
  const whatsappConfigured = Boolean(settings?.whatsapp_number && /^[1-9]\d{7,14}$/.test(settings.whatsapp_number));
  const canOrder = Boolean(settings?.accepting_orders && whatsappConfigured && orderTypes.length);
  const unavailableMessage = !whatsappConfigured
    ? "WhatsApp ordering is not configured yet. Please contact the restaurant directly."
    : !settings?.accepting_orders
      ? "Online ordering is temporarily unavailable. You can still explore the menu."
      : "Online ordering is paused until an order type is enabled.";
  return {
    canOrder, whatsappNumber: whatsappConfigured ? settings!.whatsapp_number : null, orderTypes, tableNumberRequired: Boolean(settings?.table_number_required),
    deliveryFeeUnknown: Boolean(settings?.delivery_fee_unknown || settings?.delivery_fee_minor_units === null),
    deliveryFeeMinorUnits: settings?.delivery_fee_minor_units ?? null,
    deliveryInformation: settings?.delivery_information ?? null, unavailableMessage,
  };
}
