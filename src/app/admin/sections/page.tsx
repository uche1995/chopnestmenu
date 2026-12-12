import Link from "next/link";
import { requireAdministrator } from "@/lib/permissions";
import { getPool } from "@/db/client";
import { createSection, renameSection, setSectionActive, setSectionArchived } from "@/actions/taxonomy";
import { getBrandLogoId } from "@/db/branding";
import { BrandLogo } from "@/components/brand-logo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Menu sections | Chopnest", robots: { index: false, follow: false } };

export default async function SectionsPage({ searchParams }: { searchParams: Promise<{ created?: string; updated?: string }> }) {
  await requireAdministrator();
  let logoId: string | null = null;
  try { logoId = await getBrandLogoId(); } catch { /* Retain admin navigation if branding is unavailable. */ }
  const params = await searchParams;
  const { rows } = await getPool().query("SELECT s.id,s.name,s.is_active,s.is_archived,count(DISTINCT c.id)::int AS category_count,count(i.id)::int AS item_count FROM menu_sections s LEFT JOIN categories c ON c.menu_section_id=s.id LEFT JOIN menu_items i ON i.category_id=c.id GROUP BY s.id ORDER BY s.display_order,s.name");
  return <main className="min-h-screen bg-[#f8f9f5] px-4 py-5 pb-12 sm:px-8"><div className="mx-auto max-w-4xl">
    <header className="mb-3 flex flex-wrap items-center gap-4"><BrandLogo imageId={logoId} imageClassName="h-12" /><div><Link href="/admin/dashboard" className="text-sm font-medium text-[#52763a]">← Dashboard</Link><h1 className="mt-1 text-2xl font-bold">Menu sections</h1></div></header>
    {params.created && <p role="status" className="mt-3 rounded-xl bg-green-50 p-3 text-sm">Section created.</p>}{params.updated && <p role="status" className="mt-3 rounded-xl bg-green-50 p-3 text-sm">Section updated.</p>}
    <form action={createSection} className="mt-5 grid gap-3 rounded-2xl bg-white p-4 sm:grid-cols-[1fr_auto_auto] sm:items-end"><label className="text-sm font-medium">New section<input name="name" required minLength={2} maxLength={80} className="mt-1 min-h-12 w-full rounded-xl border border-gray-300 px-3" /></label><label className="flex min-h-12 items-center gap-2 text-sm"><input type="checkbox" name="isActive" />Publish now</label><button className="min-h-12 rounded-xl bg-[#103d24] px-5 font-semibold text-white">Add section</button></form>
    <ul className="mt-5 grid gap-3 sm:grid-cols-2">{rows.map((section) => <li key={section.id} className="rounded-2xl bg-white p-4"><div className="flex justify-between gap-3"><div><h2 className="font-semibold">{section.name}</h2><p className="mt-1 text-sm text-gray-500">{section.category_count} categories · {section.item_count} items</p></div><span className="text-xs text-gray-500">{section.is_archived ? "Archived" : section.is_active ? "Published" : "Hidden"}</span></div>
      {!section.is_archived && <><form action={setSectionActive} className="mt-3"><input type="hidden" name="id" value={section.id} /><input type="hidden" name="isActive" value={String(!section.is_active)} /><button className="min-h-11 w-full rounded-xl border border-gray-300 text-sm font-medium">{section.is_active ? "Unpublish section" : "Publish section"}</button></form><details className="mt-2 rounded-xl border border-gray-200 p-3"><summary className="cursor-pointer text-sm font-medium">Edit or archive</summary><form action={renameSection} className="mt-3 grid gap-2"><input type="hidden" name="id" value={section.id} /><label className="text-sm">Section name<input name="name" defaultValue={section.name} required minLength={2} maxLength={80} className="mt-1 min-h-11 w-full rounded-xl border border-gray-300 px-3" /></label><button className="min-h-10 rounded-xl bg-[#103d24] px-3 text-sm font-semibold text-white">Save name</button></form><p className="mt-3 text-xs text-gray-600">Archiving hides this section and its menu items. The records remain available to restore.</p><form action={setSectionArchived} className="mt-2"><input type="hidden" name="id" value={section.id} /><input type="hidden" name="archived" value="true" /><button className="min-h-10 w-full rounded-xl text-sm font-medium text-red-700">Archive section</button></form></details></>}
      {section.is_archived && <form action={setSectionArchived} className="mt-3"><input type="hidden" name="id" value={section.id} /><input type="hidden" name="archived" value="false" /><button className="min-h-11 w-full rounded-xl border border-gray-300 text-sm font-medium">Restore section (hidden)</button></form>}
    </li>)}</ul>
  </div></main>;
}
