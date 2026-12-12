"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import type { PublicMenuSection } from "@/db/menu";
import { useFoodTrayStore } from "@/stores/food-tray-store";
import { buildWhatsAppTrayMessage, buildWhatsAppUrl } from "@/lib/whatsapp-order";
import type { PublicCheckoutSettings } from "@/db/checkout-settings";

function naira(minor: number | null) {
  return minor === null ? "Price to be confirmed" : new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(minor / 100);
}

export function MenuBrowser({ sections, checkoutSettings }: { sections: PublicMenuSection[]; checkoutSettings: PublicCheckoutSettings }) {
  const [query, setQuery] = useState("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [copied, setCopied] = useState(false);
  const [longMessage, setLongMessage] = useState("");
  const items = useFoodTrayStore((state) => state.items);
  const addItem = useFoodTrayStore((state) => state.addItem);
  const setQuantity = useFoodTrayStore((state) => state.setQuantity);
  const setInstructions = useFoodTrayStore((state) => state.setInstructions);
  const removeItem = useFoodTrayStore((state) => state.removeItem);
  const clear = useFoodTrayStore((state) => state.clear);
  const reconcile = useFoodTrayStore((state) => state.reconcile);
  const confirmPrice = useFoodTrayStore((state) => state.confirmPrice);
  useEffect(() => {
    void Promise.resolve(useFoodTrayStore.persist.rehydrate()).then(() => {
      reconcile(sections.flatMap((section) => section.categories.flatMap((category) => category.items)));
      setHydrated(true);
    });
  }, [reconcile, sections]);
  useEffect(() => {
    const updateScrollState = () => setShowBackToTop(window.scrollY > 400);
    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    return () => window.removeEventListener("scroll", updateScrollState);
  }, []);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const total = items.reduce((sum, item) => sum + item.quantity * item.priceMinorUnits, 0);
  const priceConfirmed = items.every((item) => item.previousPriceMinorUnits === undefined);
  const itemsAvailable = items.every((item) => item.isAvailable);
  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return sections.map((section) => ({ ...section, categories: section.categories.map((category) => ({
      ...category,
      items: category.items.filter((item) => (!availableOnly || item.isAvailable && item.priceMinorUnits !== null) && (!needle || `${item.name} ${item.description ?? ""} ${category.name} ${section.name}`.toLocaleLowerCase().includes(needle))),
    })).filter((category) => category.items.length > 0) })).filter((section) => section.categories.length > 0);
  }, [sections, query, availableOnly]);

  return <>
    <div className="mb-6 grid gap-3 sm:grid-cols-[1fr_auto]">
      <label className="sr-only" htmlFor="menu-search">Search menu</label>
      <input id="menu-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search meals, drinks and categories" className="min-h-12 rounded-xl border border-gray-300 bg-white px-4" />
      <label className="flex min-h-12 items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm"><input type="checkbox" checked={availableOnly} onChange={(event) => setAvailableOnly(event.target.checked)} />Available only</label>
    </div>
    {sections.length > 0 && <nav aria-label="Menu sections" className="mb-8 flex gap-2 overflow-x-auto pb-2">{sections.map((section) => <a key={section.slug} href={`#${section.slug}`} className="shrink-0 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium">{section.name}</a>)}</nav>}
    {visible.some((section) => section.categories.length > 0) && <nav aria-label="Menu categories" className="sticky top-[129px] z-10 -mx-4 mb-10 flex gap-2 overflow-x-auto border-y border-black/5 bg-[#f8f9f5]/95 px-4 py-3 backdrop-blur sm:top-[145px] sm:-mx-8 sm:px-8">{visible.flatMap((section) => section.categories.map((category) => <a key={category.slug} href={`#${encodeURIComponent(category.slug)}`} className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-medium shadow-sm">{category.name}</a>))}</nav>}
    {visible.length === 0 ? <p className="rounded-2xl bg-white p-6 text-gray-600">{query ? "No menu items match your search." : "There are no published menu items yet."}</p> : visible.map((section) => <section id={section.slug} key={section.slug} className="mb-12 scroll-mt-28">
      <h2 className="mb-5 text-2xl font-bold">{section.name}</h2>
      {section.categories.map((category) => <div id={category.slug} key={category.slug} className="mb-8 scroll-mt-36">
        <h3 className="mb-3 text-lg font-semibold">{category.name}</h3>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{category.items.map((item) => <li key={item.id} className="flex min-h-40 flex-col justify-between rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
          {item.imageId ? <Image src={`/api/images/${item.imageId}`} alt={item.imageAltText || item.name} width={600} height={400} sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" unoptimized className="-mx-4 -mt-4 mb-4 aspect-[4/3] w-[calc(100%+2rem)] rounded-t-2xl object-cover" /> : <div aria-label={`Chopnest menu image placeholder for ${item.name}`} className="-mx-4 -mt-4 mb-4 grid aspect-[4/3] place-items-center rounded-t-2xl bg-gradient-to-br from-[#f1f6df] to-[#e3edc8]"><span className="text-xl font-bold tracking-widest text-[#52763a]">CHOPNEST</span></div>}
          <div><div className="flex flex-wrap gap-1">{item.isPopular && <span className="text-xs text-[#52763a]">Popular</span>}{item.isNew && <span className="text-xs text-[#52763a]">New</span>}{item.isRecommended && <span className="text-xs text-[#52763a]">Recommended</span>}</div>
            <h4 className="mt-1 font-semibold">{item.name}</h4>{item.description && <p className="mt-1 text-sm text-gray-600">{item.description}</p>}
          </div><div className="mt-4 flex items-end justify-between gap-3"><span className="font-bold">{naira(item.priceMinorUnits)}</span>{item.isAvailable && item.priceMinorUnits !== null ? <button onClick={() => { addItem({ menuItemId: item.id, name: item.name, sectionName: item.sectionName, priceMinorUnits: item.priceMinorUnits!, isAvailable: true }); setTrayOpen(true); }} className="min-h-11 rounded-xl bg-[#103d24] px-4 text-sm font-semibold text-white">Add to tray</button> : <span className="text-xs font-medium text-gray-500">Currently unavailable</span>}</div>
        </li>)}</ul>
      </div>)}
    </section>)}
    <div className="h-20" aria-hidden="true" />
    {hydrated && count > 0 && !trayOpen && <button onClick={() => setTrayOpen(true)} className="fixed inset-x-4 bottom-4 z-20 mx-auto min-h-14 max-w-xl rounded-2xl bg-[#103d24] px-5 font-semibold text-white shadow-xl">View Food Tray · {count} {count === 1 ? "Item" : "Items"} · {naira(total)}</button>}
    {showBackToTop && !trayOpen && <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })} aria-label="Back to top" title="Back to top" className={`fixed right-4 z-20 grid size-12 place-items-center rounded-full bg-[#103d24] text-2xl font-semibold text-white shadow-lg transition-colors hover:bg-[#1b5734] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#103d24] ${hydrated && count > 0 ? "bottom-24" : "bottom-5"}`}>
      <span aria-hidden="true">↑</span>
    </button>}
    {trayOpen && <div className="fixed inset-0 z-30 bg-black/40" onMouseDown={(event) => { if (event.target === event.currentTarget) setTrayOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="tray-title" className="absolute inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:inset-x-auto sm:right-0 sm:top-0 sm:max-h-full sm:w-full sm:max-w-lg sm:rounded-none sm:p-6">
        <header className="flex items-center justify-between"><h2 id="tray-title" className="text-xl font-bold">Your Food Tray</h2><button onClick={() => setTrayOpen(false)} className="min-h-11 min-w-11 rounded-full border border-gray-200" aria-label="Close food tray">×</button></header>
        {items.length === 0 ? <p className="py-10 text-center text-gray-600">Your tray is empty.</p> : <ul className="mt-4 divide-y divide-gray-100">{items.map((item) => <li key={item.key} className="py-4">
          <div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{item.name}</p><p className="text-sm text-gray-500">{item.sectionName} · {naira(item.priceMinorUnits)} each</p>{!item.isAvailable && <p className="mt-1 text-sm text-red-700">This item is no longer available. Remove it to continue.</p>}</div><button onClick={() => removeItem(item.key)} className="min-h-10 rounded-lg px-2 text-sm text-red-700">Remove</button></div>
          {item.previousPriceMinorUnits !== undefined && <div className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Price changed from {naira(item.previousPriceMinorUnits)} to {naira(item.priceMinorUnits)}. <button onClick={() => confirmPrice(item.key)} className="mt-2 min-h-10 rounded-lg border border-amber-700 px-3 font-semibold">Confirm new price</button></div>}
          <label className="mt-3 block text-sm">Any special instructions for this meal?<textarea value={item.specialInstructions} maxLength={500} onChange={(event) => setInstructions(item.key, event.target.value)} placeholder="Less pepper, no onions, extra sauce…" className="mt-1 min-h-20 w-full rounded-xl border border-gray-300 p-3" /></label>
          <div className="mt-3 flex items-center justify-between"><div className="flex items-center gap-3"><button aria-label={`Decrease ${item.name} quantity`} onClick={() => setQuantity(item.key, item.quantity - 1)} className="min-h-10 min-w-10 rounded-lg border">−</button><span>{item.quantity}</span><button aria-label={`Increase ${item.name} quantity`} onClick={() => setQuantity(item.key, item.quantity + 1)} className="min-h-10 min-w-10 rounded-lg border">+</button></div><strong>{naira(item.priceMinorUnits * item.quantity)}</strong></div>
        </li>)}</ul>}
        <div className="sticky bottom-0 mt-4 space-y-3 border-t border-gray-200 bg-white pt-4"><div className="flex justify-between font-bold"><span>Tray subtotal</span><span>{naira(total)}</span></div>{!checkoutSettings.canOrder && <p className="text-sm text-gray-600">{checkoutSettings.unavailableMessage}</p>}
          <button disabled={!items.length || !checkoutSettings.canOrder || !itemsAvailable || !priceConfirmed} onClick={() => {
            if (!checkoutSettings.whatsappNumber) return;
            const message = buildWhatsAppTrayMessage(items.map((item) => ({ name: item.name, sectionName: item.sectionName, unitPriceMinorUnits: item.priceMinorUnits, quantity: item.quantity, specialInstructions: item.specialInstructions })), total);
            const url = buildWhatsAppUrl(checkoutSettings.whatsappNumber, message);
            if (url.length <= 7000) window.location.assign(url);
            else setLongMessage(message);
          }} className="min-h-12 w-full rounded-xl bg-[#103d24] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">Continue to WhatsApp</button>
          <p className="text-xs text-gray-500">Your tray will be included in the WhatsApp message. The Chopnest team will follow up with you there.</p>
          {longMessage && <div className="space-y-2 rounded-xl bg-amber-50 p-3"><p className="text-sm text-amber-950">This order message is too long for a prefilled WhatsApp link. Copy it, then open the Chopnest chat.</p><textarea readOnly value={longMessage} aria-label="Order message to copy" className="min-h-32 w-full rounded-lg border border-amber-200 bg-white p-2 text-xs" /><button onClick={async () => { try { await navigator.clipboard.writeText(longMessage); setCopied(true); } catch { setCopied(false); } }} className="min-h-10 w-full rounded-lg border border-amber-800 font-medium">{copied ? "Message copied" : "Copy order message"}</button><a href={`https://wa.me/${checkoutSettings.whatsappNumber}`} className="flex min-h-10 items-center justify-center rounded-lg bg-[#103d24] font-medium text-white">Open Chopnest WhatsApp chat</a></div>}
          <div className="flex gap-3"><button disabled={!items.length} onClick={clear} className="min-h-12 flex-1 rounded-xl border border-gray-300 disabled:opacity-50">Clear tray</button><button onClick={() => setTrayOpen(false)} className="min-h-12 flex-1 rounded-xl bg-[#103d24] font-semibold text-white">Continue browsing</button></div></div>
      </section>
    </div>}
  </>;
}
