"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type TrayItem = {
  key: string; menuItemId: string; name: string; sectionName: string; priceMinorUnits: number;
  quantity: number; specialInstructions: string; isAvailable: boolean; previousPriceMinorUnits?: number;
};
type AddItem = Omit<TrayItem, "key" | "quantity" | "specialInstructions">;
export type ReconciledMenuItem = { id: string; name: string; sectionName: string; priceMinorUnits: number | null; isAvailable: boolean };
type TrayState = {
  items: TrayItem[];
  addItem: (item: AddItem) => void;
  setQuantity: (key: string, quantity: number) => void;
  removeItem: (key: string) => void;
  setInstructions: (key: string, text: string) => void;
  reconcile: (menu: ReconciledMenuItem[]) => void;
  confirmPrice: (key: string) => void;
  updatePriceQuote: (menuItemId: string, priceMinorUnits: number) => void;
  clear: () => void;
};

export const useFoodTrayStore = create<TrayState>()(persist((set) => ({
  items: [],
  addItem: (item) => set((state) => {
    const existing = state.items.find((entry) => entry.menuItemId === item.menuItemId && !entry.specialInstructions);
    if (existing) return { items: state.items.map((entry) => entry.key === existing.key ? { ...entry, quantity: Math.min(99, entry.quantity + 1), priceMinorUnits: item.priceMinorUnits, name: item.name, sectionName: item.sectionName } : entry) };
    return { items: [...state.items, { ...item, key: crypto.randomUUID(), quantity: 1, specialInstructions: "" }] };
  }),
  setQuantity: (key, quantity) => set((state) => ({ items: quantity <= 0 ? state.items.filter((entry) => entry.key !== key) : state.items.map((entry) => entry.key === key ? { ...entry, quantity: Math.min(99, Math.max(1, Math.floor(quantity))) } : entry) })),
  removeItem: (key) => set((state) => ({ items: state.items.filter((entry) => entry.key !== key) })),
  setInstructions: (key, text) => set((state) => ({ items: state.items.map((entry) => entry.key === key ? { ...entry, specialInstructions: text.slice(0, 500) } : entry) })),
  reconcile: (menu) => set((state) => {
    const live = new Map(menu.map((item) => [item.id, item]));
    return { items: state.items.map((entry) => {
      const current = live.get(entry.menuItemId);
      if (!current) return { ...entry, isAvailable: false };
      const changed = current.priceMinorUnits !== null && current.priceMinorUnits !== entry.priceMinorUnits;
      return {
        ...entry, name: current.name, sectionName: current.sectionName,
        priceMinorUnits: current.priceMinorUnits ?? entry.priceMinorUnits,
        isAvailable: current.isAvailable && current.priceMinorUnits !== null,
        ...(changed ? { previousPriceMinorUnits: entry.priceMinorUnits } : {}),
      };
    }) };
  }),
  confirmPrice: (key) => set((state) => ({ items: state.items.map((entry) => entry.key === key ? { ...entry, previousPriceMinorUnits: undefined } : entry) })),
  updatePriceQuote: (menuItemId, priceMinorUnits) => set((state) => ({ items: state.items.map((entry) => entry.menuItemId === menuItemId ? { ...entry, previousPriceMinorUnits: entry.priceMinorUnits, priceMinorUnits, isAvailable: true } : entry) })),
  clear: () => set({ items: [] }),
}), { name: "chopnest-food-tray-v1", storage: createJSONStorage(() => localStorage), skipHydration: true }));
