import { signIn } from "@/auth";
import { getBrandLogoId } from "@/db/branding";
import { BrandLogo } from "@/components/brand-logo";

export const metadata = { title: "Administrator sign in | Chopnest", robots: { index: false, follow: false } };

export default async function AdminLoginPage() {
  let logoId: string | null = null;
  try { logoId = await getBrandLogoId(); } catch { /* Keep sign-in usable if branding cannot be loaded. */ }
  return <main className="grid min-h-screen place-items-center bg-[#f8f9f5] px-4 py-10">
    <section className="w-full max-w-sm rounded-3xl border border-black/5 bg-white p-6 shadow-sm sm:p-8">
      <BrandLogo imageId={logoId} imageClassName="h-16" />
      <h1 className="mt-6 text-2xl font-bold">Administrator sign in</h1>
      <p className="mt-2 text-sm text-gray-600">Use your provisioned Chopnest administrator account.</p>
      <form className="mt-6 space-y-4" action={async (formData: FormData) => {
        "use server";
        await signIn("credentials", { email: formData.get("email"), password: formData.get("password"), redirectTo: "/admin/dashboard" });
      }}>
        <label className="block text-sm font-medium">Email<input name="email" type="email" autoComplete="username" required maxLength={254} className="mt-1 min-h-12 w-full rounded-xl border border-gray-300 px-3" /></label>
        <label className="block text-sm font-medium">Password<input name="password" type="password" autoComplete="current-password" required maxLength={256} className="mt-1 min-h-12 w-full rounded-xl border border-gray-300 px-3" /></label>
        <button className="min-h-12 w-full rounded-xl bg-[#103d24] px-4 font-semibold text-white">Sign in</button>
      </form>
    </section>
  </main>;
}
