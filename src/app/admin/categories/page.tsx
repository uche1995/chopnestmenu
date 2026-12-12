import Link from "next/link";
import { requireAdministrator } from "@/lib/permissions";
import { getPool } from "@/db/client";
import { createCategory, renameCategory, setCategoryActive, setCategoryArchived } from "@/actions/taxonomy";
import { getBrandLogoId } from "@/db/branding";
import { BrandLogo } from "@/components/brand-logo";

export const dynamic = "force-dynamic";
export const metadata = { title: "Menu categories | Chopnest", robots: { index: false, follow: false } };

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ created?: string; updated?: string }> }) {
  await requireAdministrator();
  let logoId: string | null = null;
  try { logoId = await getBrandLogoId(); } catch { /* Retain admin navigation if branding is unavailable. */ }
  const params = await searchParams;
  const [sections, categories] = await Promise.all([
    getPool().query("SELECT id,name FROM menu_sections WHERE is_archived=false ORDER BY display_order,name"),
    getPool().query("SELECT c.id,c.name,c.is_active,c.is_archived,c.parent_category_id,s.id AS section_id,s.name AS section_name,p.name AS parent_name,count(i.id)::int AS item_count FROM categories c JOIN menu_sections s ON s.id=c.menu_section_id LEFT JOIN categories p ON p.id=c.parent_category_id LEFT JOIN menu_items i ON i.category_id=c.id GROUP BY c.id,s.id,p.name ORDER BY s.display_order,c.display_order,c.name"),
  ]);
  return <main className="min-h-screen bg-[#f8f9f5] px-4 py-5 pb-12 sm:px-8"><div className="mx-auto max-w-4xl">
    <header className="mb-3 flex flex-wrap items-center gap-4"><BrandLogo imageId={logoId} imageClassName="h-12" /><div><Link href="/admin/dashboard" className="text-sm font-medium text-[#52763a]">← Dashboard</Link><h1 className="mt-1 text-2xl font-bold">Menu categories</h1></div></header>
    {params.created && <p role="status" className="mt-3 rounded-xl bg-green-50 p-3 text-sm">Category created.</p>}{params.updated && <p role="status" className="mt-3 rounded-xl bg-green-50 p-3 text-sm">Category updated.</p>}
    <form action={createCategory} className="mt-5 grid gap-3 rounded-2xl bg-white p-4 sm:grid-cols-2"><label className="text-sm font-medium">Category name<input name="name" required minLength={2} maxLength={80} className="mt-1 min-h-12 w-full rounded-xl border border-gray-300 px-3" /></label><label className="text-sm font-medium">Menu section<select name="sectionId" required className="mt-1 min-h-12 w-full rounded-xl border border-gray-300 bg-white px-3">{sections.rows.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}</select></label>
      <label className="text-sm font-medium">Parent category <span className="font-normal text-gray-500">(optional)</span><select name="parentId" className="mt-1 min-h-12 w-full rounded-xl border border-gray-300 bg-white px-3"><option value="">None</option>{categories.rows.filter((category) => !category.is_archived).map((category) => <option key={category.id} value={category.id}>{category.section_name} · {category.name}</option>)}</select></label>
      <div className="flex items-center justify-between gap-3"><label className="flex min-h-12 items-center gap-2 text-sm"><input type="checkbox" name="isActive" />Publish now</label><button className="min-h-12 rounded-xl bg-[#103d24] px-5 font-semibold text-white">Add category</button></div>
    </form>
    <ul className="mt-5 grid gap-3 sm:grid-cols-2">{categories.rows.map((category) => <li key={category.id} className="rounded-2xl bg-white p-4"><div className="flex justify-between gap-3"><div><h2 className="font-semibold">{category.name}</h2><p className="mt-1 text-sm text-gray-500">{category.section_name}{category.parent_name ? ` · under ${category.parent_name}` : ""} · {category.item_count} items</p></div><span className="text-xs text-gray-500">{category.is_archived ? "Archived" : category.is_active ? "Published" : "Hidden"}</span></div>
      {!category.is_archived && <><form action={setCategoryActive} className="mt-3"><input type="hidden" name="id" value={category.id} /><input type="hidden" name="isActive" value={String(!category.is_active)} /><button className="min-h-11 w-full rounded-xl border border-gray-300 text-sm font-medium">{category.is_active ? "Unpublish category" : "Publish category"}</button></form><details className="mt-2 rounded-xl border border-gray-200 p-3"><summary className="cursor-pointer text-sm font-medium">Edit or archive</summary><form action={renameCategory} className="mt-3 grid gap-2"><input type="hidden" name="id" value={category.id} /><label className="text-sm">Category name<input name="name" defaultValue={category.name} required minLength={2} maxLength={80} className="mt-1 min-h-11 w-full rounded-xl border border-gray-300 px-3" /></label><button className="min-h-10 rounded-xl bg-[#103d24] px-3 text-sm font-semibold text-white">Save name</button></form><p className="mt-3 text-xs text-gray-600">Archiving hides this category and its menu items. The records remain available to restore.</p><form action={setCategoryArchived} className="mt-2"><input type="hidden" name="id" value={category.id} /><input type="hidden" name="archived" value="true" /><button className="min-h-10 w-full rounded-xl text-sm font-medium text-red-700">Archive category</button></form></details></>}
      {category.is_archived && <form action={setCategoryArchived} className="mt-3"><input type="hidden" name="id" value={category.id} /><input type="hidden" name="archived" value="false" /><button className="min-h-11 w-full rounded-xl border border-gray-300 text-sm font-medium">Restore category (hidden)</button></form>}
    </li>)}</ul>
  </div></main>;
}
