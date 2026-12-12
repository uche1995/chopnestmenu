import { requireAdministrator } from "@/lib/permissions";
import { signOut } from "@/auth";
import Link from "next/link";
import { getBrandLogoId } from "@/db/branding";
import { BrandLogo } from "@/components/brand-logo";

export const metadata = { title: "Dashboard | Chopnest", robots: { index: false, follow: false } };

export default async function AdminDashboardPage() {
  const administrator = await requireAdministrator();
  let logoId: string | null = null;
  try { logoId = await getBrandLogoId(); } catch { /* Keep dashboard navigation usable if branding cannot be loaded. */ }
  return <main className="min-h-screen bg-[#f8f9f5] px-4 py-6 sm:px-8">
    <div className="mx-auto max-w-5xl">
      <header className="flex flex-wrap items-center justify-between gap-4"><div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2"><BrandLogo imageId={logoId} imageClassName="h-12" /><div><p className="text-sm font-semibold text-[#52763a]">ADMIN</p><h1 className="mt-1 text-2xl font-bold">Dashboard</h1></div></div>
        <form action={async () => { "use server"; await signOut({ redirectTo: "/admin/login" }); }}><button className="min-h-11 rounded-xl border border-gray-300 bg-white px-4 font-medium">Sign out</button></form>
      </header>
      <section className="mt-8 rounded-2xl bg-white p-5 shadow-sm"><h2 className="font-semibold">Welcome, {administrator.name}</h2><p className="mt-2 text-sm text-gray-600">The administration workspace is being built. Database-backed catalog management is not available until the database is configured.</p></section>
      <nav className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {["Menu", "Sections", "Categories", "Add-ons", "Packaging", "Orders", "Settings", "Account"].map((label) => <div key={label} className="rounded-2xl border border-black/5 bg-white p-4">{label === "Menu" || label === "Sections" || label === "Categories" || label === "Settings" ? <Link href={`/admin/${label.toLowerCase()}`} className="font-semibold text-[#103d24]">{label} management →</Link> : <h2 className="font-semibold">{label}</h2>}<p className="mt-1 text-sm text-gray-500">{label === "Menu" ? "Add menu items and manage availability." : label === "Sections" || label === "Categories" ? "Create and publish menu organization." : label === "Settings" ? "Configure WhatsApp ordering and available order types." : "Implementation pending"}</p></div>)}
      </nav>
    </div>
  </main>;
}
