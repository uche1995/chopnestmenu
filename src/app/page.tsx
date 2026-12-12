import { getPublicMenu } from "@/db/menu";
import { getBrandLogoId } from "@/db/branding";
import { BrandLogo } from "@/components/brand-logo";
import { MenuBrowser } from "@/components/menu-browser";
import { ScrollAwareMenuLink } from "@/components/scroll-aware-menu-link";
import { getPublicCheckoutSettings, type PublicCheckoutSettings } from "@/db/checkout-settings";
import { MapPin } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function Home() {
  let menu = null;
  let menuUnavailable = false;
  try { menu = await getPublicMenu(); } catch { menuUnavailable = true; }
  let checkoutSettings: PublicCheckoutSettings = { canOrder: false, whatsappNumber: null, orderTypes: [], tableNumberRequired: false, deliveryFeeUnknown: true, deliveryFeeMinorUnits: null, deliveryInformation: null, unavailableMessage: "Online ordering is temporarily unavailable. You can still explore the menu." };
  try { checkoutSettings = await getPublicCheckoutSettings(); } catch { /* Keep ordering disabled if current settings cannot be read. */ }
  let logoId: string | null = null;
  try { logoId = await getBrandLogoId(); } catch { /* The wordmark remains a readable fallback if database branding is unavailable. */ }
  return (
    <main className="min-h-screen bg-[#f8f9f5] text-[#202420]">
      <header className="sticky top-0 z-10 border-b border-black/5 bg-white/95 px-4 py-4 backdrop-blur sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <BrandLogo imageId={logoId} imageClassName="h-24 sm:h-28" />
          <ScrollAwareMenuLink />
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-8 sm:py-24">
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-[.18em] text-[#52763a]"><MapPin aria-hidden="true" size={17} strokeWidth={2.25} className="shrink-0" /><span>Jason Plaza, 18 Brackenbury Street, Abakaliki</span></p>
        <h1 className="max-w-2xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">What are you craving today?</h1>
        <p className="mt-5 max-w-xl text-lg text-gray-600">Explore our menu and build your perfect food tray.</p>
        <a id="browse-menu-cta" href="#menu" className="mt-8 inline-flex rounded-full bg-[#103d24] px-6 py-3 font-semibold text-white">Browse the menu</a>
      </section>
      <section id="menu" className="mx-auto max-w-6xl px-4 pb-16 sm:px-8">
        <h2 className="text-2xl font-bold">Explore our menu</h2>
        <p className="mb-5 mt-1 text-xs text-gray-500">Menu images are generated representations; actual presentation may vary.</p>
        {menuUnavailable ? <div role="status" className="rounded-3xl border border-black/5 bg-white p-6 text-gray-600">The menu is temporarily unavailable. Please try again later.</div> : <MenuBrowser sections={menu ?? []} checkoutSettings={checkoutSettings} />}
      </section>
      <footer className="border-t border-black/5 px-4 py-8 text-center text-sm text-gray-600">Please inform our team of any food allergies or dietary requirements before placing your order.</footer>
    </main>
  );
}
