import Link from "next/link";
import { requireAdministrator } from "@/lib/permissions";
import { getPool } from "@/db/client";
import { createMenuItem, setMenuItemArchived, setMenuItemAvailability, updateMenuItem } from "@/actions/menu";
import { ImageUploader } from "@/components/image-uploader";
import { getBrandLogoId } from "@/db/branding";
import { BrandLogo } from "@/components/brand-logo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Menu management | Chopnest", robots: { index: false, follow: false } };

export default async function AdminMenuPage({ searchParams }: { searchParams: Promise<{ created?: string; updated?: string }> }) {
  await requireAdministrator();
  let logoId: string | null = null;
  try { logoId = await getBrandLogoId(); } catch { /* Retain admin navigation if branding is unavailable. */ }
  const params = await searchParams;
  const [categoryResult, itemResult] = await Promise.all([
    getPool().query(`SELECT c.id,c.name AS category_name,s.name AS section_name FROM categories c JOIN menu_sections s ON s.id=c.menu_section_id WHERE c.is_active=true AND c.is_archived=false AND s.is_active=true AND s.is_archived=false ORDER BY s.display_order,c.display_order,c.name`),
    getPool().query(`SELECT i.id,i.name,i.price_minor_units,i.is_available,i.is_listed,i.is_archived,i.requires_admin_review,i.internal_notes,c.name AS category_name,s.name AS section_name FROM menu_items i JOIN categories c ON c.id=i.category_id JOIN menu_sections s ON s.id=c.menu_section_id ORDER BY s.display_order,c.display_order,i.display_order,i.name`),
  ]);
  const categories = categoryResult.rows;
  const items = itemResult.rows;
  return <main className="min-h-screen bg-[#f8f9f5] px-4 py-5 pb-12 sm:px-8">
    <div className="mx-auto max-w-5xl">
      <header className="flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap items-center gap-4"><BrandLogo imageId={logoId} imageClassName="h-12" /><div><Link href="/admin/dashboard" className="text-sm font-medium text-[#52763a]">← Dashboard</Link><h1 className="mt-1 text-2xl font-bold">Menu management</h1></div></div><p className="text-sm text-gray-600">{items.length} items</p></header>
      {params.created && <p role="status" className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">Menu item added.</p>}
      {params.updated && <p role="status" className="mt-4 rounded-xl bg-green-50 p-3 text-sm text-green-900">Menu item updated.</p>}
      <section className="mt-6 rounded-2xl border border-black/5 bg-white p-4 sm:p-6">
        <h2 className="text-lg font-bold">Add menu item</h2>
        {categories.length === 0 ? <p className="mt-3 text-sm text-gray-600">Create and publish a menu section and category before adding items.</p> : <form action={createMenuItem} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">Item name<input name="name" required minLength={2} maxLength={120} className="mt-1 min-h-12 w-full rounded-xl border border-gray-300 px-3" /></label>
          <label className="text-sm font-medium">Category<select name="categoryId" required className="mt-1 min-h-12 w-full rounded-xl border border-gray-300 bg-white px-3">{categories.map((category) => <option key={category.id} value={category.id}>{category.section_name} · {category.category_name}</option>)}</select></label>
          <label className="text-sm font-medium">Price in ₦ <span className="font-normal text-gray-500">(leave empty while pending)</span><input name="priceNaira" type="number" min="1" max="1000000" step="1" inputMode="numeric" className="mt-1 min-h-12 w-full rounded-xl border border-gray-300 px-3" /></label>
          <label className="text-sm font-medium">Internal note<input name="internalNotes" maxLength={500} className="mt-1 min-h-12 w-full rounded-xl border border-gray-300 px-3" /></label>
          <ImageUploader />
          <div className="grid gap-2 text-sm sm:col-span-2 sm:grid-cols-3">
            <label className="flex min-h-11 items-center gap-2"><input name="isListed" type="checkbox" />Listed on menu</label>
            <label className="flex min-h-11 items-center gap-2"><input name="isAvailable" type="checkbox" />Available to order</label>
            <label className="flex min-h-11 items-center gap-2"><input name="requiresAdminReview" type="checkbox" />Needs management review</label>
          </div>
          <button className="min-h-12 rounded-xl bg-[#103d24] px-5 font-semibold text-white sm:col-span-2 sm:justify-self-start">Add item</button>
        </form>}
      </section>
      <section className="mt-8"><h2 className="mb-3 text-lg font-bold">Catalogue</h2>
        {items.length === 0 ? <p className="rounded-2xl bg-white p-5 text-gray-600">No menu items yet.</p> : <ul className="grid gap-3 sm:grid-cols-2">{items.map((item) => <li key={item.id} className="rounded-2xl border border-black/5 bg-white p-4">
          <div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{item.name}</p><p className="mt-1 text-sm text-gray-500">{item.section_name} · {item.category_name}</p><p className="mt-2 font-semibold">{item.price_minor_units === null ? "Price pending" : new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(Number(item.price_minor_units) / 100)}</p></div>
            <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs">{item.is_archived ? "Archived" : item.is_available ? "Available" : "Unavailable"}</span></div>
          <p className="mt-2 text-xs text-gray-500">{item.is_listed ? "Listed" : "Delisted"}{item.requires_admin_review ? " · Needs review" : ""}</p>
          {!item.is_archived ? <>
            <form action={setMenuItemAvailability} className="mt-4"><input type="hidden" name="itemId" value={item.id} /><input type="hidden" name="isAvailable" value={String(!item.is_available)} /><button disabled={!item.is_available && (item.price_minor_units === null || !item.is_listed || item.requires_admin_review)} className="min-h-11 w-full rounded-xl border border-[#103d24] px-4 text-sm font-semibold text-[#103d24] disabled:opacity-45">{item.is_available ? "Mark unavailable" : "Mark available"}</button></form>
            <details className="mt-3 rounded-xl border border-gray-200 p-3"><summary className="min-h-8 cursor-pointer font-medium">Edit item and review status</summary>
              <form action={updateMenuItem} className="mt-3 grid gap-3">
                <input type="hidden" name="itemId" value={item.id} />
                <label className="text-sm font-medium">Name<input name="name" defaultValue={item.name} required minLength={2} maxLength={120} className="mt-1 min-h-11 w-full rounded-xl border border-gray-300 px-3" /></label>
                <label className="text-sm font-medium">Price in ₦<input name="priceNaira" type="number" min="1" max="1000000" step="1" inputMode="numeric" defaultValue={item.price_minor_units === null ? "" : Number(item.price_minor_units) / 100} className="mt-1 min-h-11 w-full rounded-xl border border-gray-300 px-3" /></label>
                <label className="text-sm font-medium">Internal note<input name="internalNotes" maxLength={500} defaultValue={item.internal_notes ?? ""} className="mt-1 min-h-11 w-full rounded-xl border border-gray-300 px-3" /></label>
                <label className="flex min-h-10 items-center gap-2 text-sm"><input name="isListed" type="checkbox" defaultChecked={item.is_listed} />List on customer menu</label>
                <label className="flex min-h-10 items-center gap-2 text-sm"><input name="isAvailable" type="checkbox" defaultChecked={item.is_available} />Available to order</label>
                <label className="flex min-h-10 items-center gap-2 text-sm"><input name="requiresAdminReview" type="checkbox" defaultChecked={item.requires_admin_review} />Needs management review</label>
                <button className="min-h-11 rounded-xl bg-[#103d24] px-4 font-semibold text-white">Save item</button>
              </form>
            </details>
            <form action={setMenuItemArchived} className="mt-2"><input type="hidden" name="itemId" value={item.id} /><input type="hidden" name="archived" value="true" /><button className="min-h-10 w-full rounded-xl px-3 text-sm font-medium text-red-700">Archive item</button></form>
          </> : <form action={setMenuItemArchived} className="mt-4"><input type="hidden" name="itemId" value={item.id} /><input type="hidden" name="archived" value="false" /><button className="min-h-11 w-full rounded-xl border border-gray-300 text-sm font-medium">Restore item</button></form>}
        </li>)}</ul>}
      </section>
    </div>
  </main>;
}
