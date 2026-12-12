import Link from "next/link";
import { requireAdministrator } from "@/lib/permissions";
import { getPool } from "@/db/client";
import { getBrandLogoId } from "@/db/branding";
import { BrandLogo } from "@/components/brand-logo";
import { saveOrderSettings } from "@/actions/settings";

export const dynamic = "force-dynamic";
export const metadata = { title: "Order settings | Chopnest", robots: { index: false, follow: false } };

export default async function AdminSettingsPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  await requireAdministrator();
  const [{ rows }, params, logoId] = await Promise.all([
    getPool().query("SELECT whatsapp_number,accepting_orders,dine_in_enabled,takeaway_enabled,delivery_enabled,table_number_required,delivery_fee_minor_units,delivery_fee_unknown,delivery_information FROM restaurant_settings WHERE id=1"),
    searchParams,
    getBrandLogoId().catch(() => null),
  ]);
  const settings = rows[0] as {
    whatsapp_number: string | null; accepting_orders: boolean; dine_in_enabled: boolean; takeaway_enabled: boolean; delivery_enabled: boolean;
    table_number_required: boolean; delivery_fee_minor_units: number | null; delivery_fee_unknown: boolean; delivery_information: string | null;
  } | undefined;
  return <main className="min-h-screen bg-[#f8f9f5] px-4 py-5 pb-12 sm:px-8"><div className="mx-auto max-w-3xl">
    <header className="mb-5 flex flex-wrap items-center gap-4"><BrandLogo imageId={logoId} imageClassName="h-12" /><div><Link href="/admin/dashboard" className="text-sm font-medium text-[#52763a]">← Dashboard</Link><h1 className="mt-1 text-2xl font-bold">Order settings</h1></div></header>
    {params.saved && <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">Order settings saved.</p>}
    {params.error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-900">{params.error === "invalid" ? "Enter a valid international WhatsApp number using its country code." : params.error === "order-type" ? "Enable at least one order type before accepting orders." : params.error === "delivery-fee" ? "Enter a delivery fee or mark it as unknown." : "Settings could not be saved. Try again."}</p>}
    <form action={saveOrderSettings} className="space-y-5 rounded-2xl border border-black/5 bg-white p-4 sm:p-6">
      <label className="block text-sm font-medium">WhatsApp Business number <span className="font-normal text-gray-500">(international country code required)</span><input name="whatsappNumber" type="tel" inputMode="tel" defaultValue={settings?.whatsapp_number ?? "2347025352494"} placeholder="2348012345678" required pattern="[+]?[0-9 ()-]{8,32}" className="mt-1 min-h-12 w-full rounded-xl border border-gray-300 px-3" /></label>
      <fieldset><legend className="font-semibold">Available order types</legend><div className="mt-2 grid gap-2 sm:grid-cols-3">
        <label className="flex min-h-12 items-center gap-2 rounded-xl border border-gray-200 px-3"><input name="dineInEnabled" type="checkbox" defaultChecked={settings?.dine_in_enabled} />Dine-in</label>
        <label className="flex min-h-12 items-center gap-2 rounded-xl border border-gray-200 px-3"><input name="takeawayEnabled" type="checkbox" defaultChecked={settings?.takeaway_enabled} />Takeaway</label>
        <label className="flex min-h-12 items-center gap-2 rounded-xl border border-gray-200 px-3"><input name="deliveryEnabled" type="checkbox" defaultChecked={settings?.delivery_enabled} />Delivery</label>
      </div></fieldset>
      <label className="flex min-h-12 items-center gap-2 text-sm"><input name="acceptingOrders" type="checkbox" defaultChecked={settings?.accepting_orders} />Accept online orders</label>
      <label className="flex min-h-12 items-center gap-2 text-sm"><input name="tableNumberRequired" type="checkbox" defaultChecked={settings?.table_number_required} />Require a table number for dine-in</label>
      <fieldset className="space-y-3 rounded-xl border border-gray-200 p-3"><legend className="px-1 font-semibold">Delivery charges</legend>
        <label className="flex min-h-10 items-center gap-2 text-sm"><input name="deliveryFeeUnknown" type="checkbox" defaultChecked={settings?.delivery_fee_unknown ?? true} />Delivery fee is confirmed with the customer</label>
        <label className="block text-sm font-medium">Known delivery fee in ₦<input name="deliveryFeeNaira" type="number" min="0" max="1000000" step="1" inputMode="numeric" defaultValue={settings?.delivery_fee_minor_units === null || settings?.delivery_fee_minor_units === undefined ? "" : Number(settings.delivery_fee_minor_units) / 100} className="mt-1 min-h-11 w-full rounded-xl border border-gray-300 px-3" /></label>
        <label className="block text-sm font-medium">Delivery information<textarea name="deliveryInformation" maxLength={500} defaultValue={settings?.delivery_information ?? ""} className="mt-1 min-h-20 w-full rounded-xl border border-gray-300 p-3" /></label>
      </fieldset>
      <button className="min-h-12 w-full rounded-xl bg-[#103d24] px-5 font-semibold text-white sm:w-auto">Save order settings</button>
    </form>
  </div></main>;
}
