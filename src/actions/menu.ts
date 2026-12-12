"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdministrator } from "@/lib/permissions";
import { getPool } from "@/db/client";
import { menuPublicationIssue } from "@/lib/menu-policy";

const createItemSchema = z.object({
  categoryId: z.string().uuid(), name: z.string().trim().min(2).max(120), priceNaira: z.number().int().positive().max(1_000_000).nullable(),
  isListed: z.boolean(), isAvailable: z.boolean(), requiresAdminReview: z.boolean(), internalNotes: z.string().max(500).nullable(),
  imageId: z.string().uuid().nullable(), imageAltText: z.string().max(200).nullable(),
}).refine((data) => menuPublicationIssue(data) === null, { message: "The item's price, review and publication settings are inconsistent." });

export async function createMenuItem(formData: FormData) {
  const administrator = await requireAdministrator();
  const rawPrice = String(formData.get("priceNaira") ?? "").trim();
  const parsed = createItemSchema.safeParse({
    categoryId: formData.get("categoryId"), name: formData.get("name"), priceNaira: rawPrice === "" ? null : Number(rawPrice),
    isListed: formData.get("isListed") === "on", isAvailable: formData.get("isAvailable") === "on",
    requiresAdminReview: formData.get("requiresAdminReview") === "on", internalNotes: String(formData.get("internalNotes") ?? "").trim() || null,
    imageId: String(formData.get("imageId") ?? "") || null, imageAltText: String(formData.get("imageAltText") ?? "").trim() || null,
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Please check the menu item details.");
  const item = parsed.data;
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const categoryResult = await client.query(
      `SELECT c.id,c.menu_section_id,s.name AS section_name,c.name AS category_name FROM categories c
       JOIN menu_sections s ON s.id=c.menu_section_id WHERE c.id=$1 AND c.is_active=true AND c.is_archived=false AND s.is_active=true AND s.is_archived=false`, [item.categoryId],
    );
    if (!categoryResult.rows[0]) throw new Error("Choose an active menu category.");
    const category = categoryResult.rows[0];
    if (item.imageId) {
      const { rows: imageRows } = await client.query("SELECT id FROM media_assets WHERE id=$1 AND visibility='public'", [item.imageId]);
      if (!imageRows[0]) throw new Error("The uploaded image could not be found or is not public.");
    }
    const result = await client.query(
      `INSERT INTO menu_items(category_id,name,slug,price_minor_units,is_listed,is_available,requires_admin_review,internal_notes,image_id,image_alt_text,display_order)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,COALESCE((SELECT MAX(display_order)+1 FROM menu_items WHERE category_id=$1),1)) RETURNING id`,
      [item.categoryId, item.name, `${item.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${crypto.randomUUID().slice(0, 8)}`,
       item.priceNaira === null ? null : item.priceNaira * 100, item.isListed, item.isAvailable, item.requiresAdminReview, item.internalNotes, item.imageId, item.imageAltText],
    );
    await client.query(
      "INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,'create','menu_item',$2,$3::jsonb)",
      [administrator.id, result.rows[0].id, JSON.stringify({ name: item.name, category: category.category_name, priceMinorUnits: item.priceNaira === null ? null : item.priceNaira * 100, isListed: item.isListed, isAvailable: item.isAvailable, requiresAdminReview: item.requiresAdminReview })],
    );
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/menu");
  redirect("/admin/menu?created=1");
}

const availabilitySchema = z.object({ itemId: z.string().uuid(), isAvailable: z.boolean() });
export async function setMenuItemAvailability(formData: FormData) {
  const administrator = await requireAdministrator();
  const parsed = availabilitySchema.safeParse({ itemId: formData.get("itemId"), isAvailable: formData.get("isAvailable") === "true" });
  if (!parsed.success) throw new Error("Invalid availability update.");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `UPDATE menu_items i SET is_available=$2,updated_at=now() WHERE i.id=$1 AND (NOT $2 OR (i.is_listed=true AND i.is_archived=false AND i.requires_admin_review=false AND i.price_minor_units IS NOT NULL
       AND EXISTS(SELECT 1 FROM categories c JOIN menu_sections s ON s.id=c.menu_section_id WHERE c.id=i.category_id AND c.is_active=true AND c.is_archived=false AND s.is_active=true AND s.is_archived=false
         AND (c.parent_category_id IS NULL OR EXISTS(SELECT 1 FROM categories p WHERE p.id=c.parent_category_id AND p.menu_section_id=c.menu_section_id AND p.is_active=true AND p.is_archived=false))))) RETURNING i.name,i.is_available`,
      [parsed.data.itemId, parsed.data.isAvailable],
    );
    if (!rows[0]) throw new Error("This item cannot be made available. Check its price, listing state and active category/section.");
    await client.query("INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,'availability','menu_item',$2,$3::jsonb)", [administrator.id, parsed.data.itemId, JSON.stringify({ isAvailable: rows[0].is_available })]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/menu");
  redirect("/admin/menu?updated=1");
}

const editItemSchema = z.object({
  itemId: z.string().uuid(), name: z.string().trim().min(2).max(120), priceNaira: z.number().int().positive().max(1_000_000).nullable(),
  isListed: z.boolean(), isAvailable: z.boolean(), requiresAdminReview: z.boolean(), internalNotes: z.string().max(500).nullable(),
}).refine((item) => menuPublicationIssue(item) === null, { message: "The item's price, review and publication settings are inconsistent." });

export async function updateMenuItem(formData: FormData) {
  const administrator = await requireAdministrator();
  const rawPrice = String(formData.get("priceNaira") ?? "").trim();
  const parsed = editItemSchema.safeParse({
    itemId: formData.get("itemId"), name: formData.get("name"), priceNaira: rawPrice === "" ? null : Number(rawPrice),
    isListed: formData.get("isListed") === "on", isAvailable: formData.get("isAvailable") === "on",
    requiresAdminReview: formData.get("requiresAdminReview") === "on", internalNotes: String(formData.get("internalNotes") ?? "").trim() || null,
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Please check the menu item details.");
  const item = parsed.data;
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows: beforeRows } = await client.query(
      `SELECT i.name,i.price_minor_units,i.is_listed,i.is_available,i.requires_admin_review,i.internal_notes,
        c.id AS category_id,c.is_active AS category_active,c.is_archived AS category_archived,c.parent_category_id,
        s.is_active AS section_active,s.is_archived AS section_archived,p.is_active AS parent_active,p.is_archived AS parent_archived
       FROM menu_items i JOIN categories c ON c.id=i.category_id JOIN menu_sections s ON s.id=c.menu_section_id
       LEFT JOIN categories p ON p.id=c.parent_category_id WHERE i.id=$1 AND i.is_archived=false FOR UPDATE OF i`, [item.itemId],
    );
    const before = beforeRows[0];
    if (!before) throw new Error("Menu item not found or archived.");
    const ancestorActive = before.category_active && !before.category_archived && before.section_active && !before.section_archived
      && (before.parent_category_id === null || (before.parent_active && !before.parent_archived));
    if (item.isAvailable && !ancestorActive) throw new Error("Activate the item's section and category before making it available.");
    const priceMinorUnits = item.priceNaira === null ? null : item.priceNaira * 100;
    const { rows: afterRows } = await client.query(
      `UPDATE menu_items SET name=$2,price_minor_units=$3,is_listed=$4,is_available=$5,requires_admin_review=$6,internal_notes=$7,updated_at=now()
       WHERE id=$1 RETURNING id,name,price_minor_units,is_listed,is_available,requires_admin_review,internal_notes`,
      [item.itemId, item.name, priceMinorUnits, item.isListed, item.isAvailable, item.requiresAdminReview, item.internalNotes],
    );
    const snapshot = (row: Record<string, unknown>) => ({
      name: row.name, priceMinorUnits: row.price_minor_units, isListed: row.is_listed, isAvailable: row.is_available,
      requiresAdminReview: row.requires_admin_review, internalNotes: row.internal_notes,
    });
    await client.query(
      "INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,previous_value,new_value) VALUES($1,'update','menu_item',$2,$3::jsonb,$4::jsonb)",
      [administrator.id, item.itemId, JSON.stringify(snapshot(before)), JSON.stringify(snapshot(afterRows[0]))],
    );
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/menu");
  redirect("/admin/menu?updated=1");
}

export async function setMenuItemArchived(formData: FormData) {
  const administrator = await requireAdministrator();
  const parsed = z.object({ itemId: z.string().uuid(), archived: z.boolean() }).safeParse({ itemId: formData.get("itemId"), archived: formData.get("archived") === "true" });
  if (!parsed.success) throw new Error("Invalid archive update.");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `UPDATE menu_items SET is_archived=$2,is_listed=CASE WHEN $2 THEN false ELSE is_listed END,
       is_available=CASE WHEN $2 THEN false ELSE is_available END,updated_at=now() WHERE id=$1 AND is_archived<>$2
       RETURNING name,is_archived,is_listed,is_available`, [parsed.data.itemId, parsed.data.archived],
    );
    if (!rows[0]) throw new Error("Menu item was not found or is already in that state.");
    await client.query("INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,$2,'menu_item',$3,$4::jsonb)", [administrator.id, parsed.data.archived ? "archive" : "restore", parsed.data.itemId, JSON.stringify({ isArchived: rows[0].is_archived, isListed: rows[0].is_listed, isAvailable: rows[0].is_available })]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/menu");
  redirect("/admin/menu?updated=1");
}
