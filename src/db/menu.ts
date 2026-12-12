import "server-only";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db/client";
import { categories, menuItems, menuSections } from "@/db/schema";

export type PublicMenuItem = {
  id: string; name: string; description: string | null; priceMinorUnits: number | null; isAvailable: boolean;
  isPopular: boolean; isNew: boolean; isRecommended: boolean; sectionName: string; sectionSlug: string;
  categoryName: string; categorySlug: string; imageId: string | null; imageAltText: string | null;
};
export type PublicMenuSection = { name: string; slug: string; categories: { name: string; slug: string; items: PublicMenuItem[] }[] };
const parentCategory = alias(categories, "parent_category");

export async function getPublicMenu(): Promise<PublicMenuSection[]> {
  const rows = await getDb().select({
    sectionName: menuSections.name, sectionSlug: menuSections.slug, categoryName: categories.name, categorySlug: categories.slug,
    id: menuItems.id, name: menuItems.name, description: menuItems.description, priceMinorUnits: menuItems.priceMinorUnits,
    isAvailable: menuItems.isAvailable, isPopular: menuItems.isPopular, isNew: menuItems.isNew, isRecommended: menuItems.isRecommended,
    imageId: menuItems.imageId, imageAltText: menuItems.imageAltText,
  }).from(menuSections).innerJoin(categories, eq(categories.menuSectionId, menuSections.id)).leftJoin(parentCategory, eq(categories.parentCategoryId, parentCategory.id)).innerJoin(menuItems, eq(menuItems.categoryId, categories.id))
    .where(and(eq(menuSections.isActive, true), eq(menuSections.isArchived, false), eq(categories.isActive, true), eq(categories.isArchived, false),
      or(isNull(categories.parentCategoryId), and(eq(parentCategory.menuSectionId, categories.menuSectionId), eq(parentCategory.isActive, true), eq(parentCategory.isArchived, false))),
      eq(menuItems.isListed, true), eq(menuItems.isArchived, false)))
    .orderBy(asc(menuSections.displayOrder), asc(categories.displayOrder), asc(menuItems.displayOrder), asc(menuItems.name));
  const sections = new Map<string, PublicMenuSection>();
  for (const row of rows) {
    let section = sections.get(row.sectionSlug);
    if (!section) { section = { name: row.sectionName, slug: row.sectionSlug, categories: [] }; sections.set(row.sectionSlug, section); }
    const categorySlug = `${row.sectionSlug}/${row.categorySlug}`;
    let category = section.categories.find((entry) => entry.slug === categorySlug);
    if (!category) { category = { name: row.categoryName, slug: categorySlug, items: [] }; section.categories.push(category); }
    category.items.push({ ...row, sectionName: row.sectionName, sectionSlug: row.sectionSlug, categoryName: row.categoryName, categorySlug: row.categorySlug });
  }
  return [...sections.values()];
}
