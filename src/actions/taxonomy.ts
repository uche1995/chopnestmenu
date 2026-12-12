"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdministrator } from "@/lib/permissions";
import { getPool } from "@/db/client";

const slugify = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function createSection(formData: FormData) {
  const admin = await requireAdministrator();
  const parsed = z.object({ name: z.string().trim().min(2).max(80), isActive: z.boolean() }).safeParse({ name: formData.get("name"), isActive: formData.get("isActive") === "on" });
  if (!parsed.success) throw new Error("Enter a section name (2–80 characters).");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const slug = `${slugify(parsed.data.name)}-${crypto.randomUUID().slice(0, 8)}`;
    const { rows } = await client.query("INSERT INTO menu_sections(name,slug,display_order,is_active) VALUES($1,$2,COALESCE((SELECT MAX(display_order)+1 FROM menu_sections),1),$3) RETURNING id", [parsed.data.name, slug, parsed.data.isActive]);
    await client.query("INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,'create','menu_section',$2,$3::jsonb)", [admin.id, rows[0].id, JSON.stringify({ name: parsed.data.name, slug, isActive: parsed.data.isActive })]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/sections");
  redirect("/admin/sections?created=1");
}

export async function setSectionActive(formData: FormData) {
  const admin = await requireAdministrator();
  const parsed = z.object({ id: z.string().uuid(), isActive: z.boolean() }).safeParse({ id: formData.get("id"), isActive: formData.get("isActive") === "true" });
  if (!parsed.success) throw new Error("Invalid section update.");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query("UPDATE menu_sections SET is_active=$2,updated_at=now() WHERE id=$1 AND is_archived=false RETURNING name,is_active", [parsed.data.id, parsed.data.isActive]);
    if (!rows[0]) throw new Error("Section not found or archived.");
    await client.query("INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,'publication','menu_section',$2,$3::jsonb)", [admin.id, parsed.data.id, JSON.stringify({ isActive: rows[0].is_active })]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/sections");
  redirect("/admin/sections?updated=1");
}

export async function renameSection(formData: FormData) {
  const admin = await requireAdministrator();
  const parsed = z.object({ id: z.string().uuid(), name: z.string().trim().min(2).max(80) }).safeParse({ id: formData.get("id"), name: formData.get("name") });
  if (!parsed.success) throw new Error("Enter a section name (2–80 characters).");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query("UPDATE menu_sections SET name=$2,updated_at=now() WHERE id=$1 AND is_archived=false RETURNING name", [parsed.data.id, parsed.data.name]);
    if (!rows[0]) throw new Error("Section not found or archived.");
    await client.query("INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,'rename','menu_section',$2,$3::jsonb)", [admin.id, parsed.data.id, JSON.stringify({ name: rows[0].name })]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/sections"); revalidatePath("/admin/categories"); revalidatePath("/admin/menu");
  redirect("/admin/sections?updated=1");
}

export async function setSectionArchived(formData: FormData) {
  const admin = await requireAdministrator();
  const parsed = z.object({ id: z.string().uuid(), archived: z.boolean() }).safeParse({ id: formData.get("id"), archived: formData.get("archived") === "true" });
  if (!parsed.success) throw new Error("Invalid section archive update.");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query("UPDATE menu_sections SET is_archived=$2,is_active=false,updated_at=now() WHERE id=$1 AND is_archived<>$2 RETURNING name,is_archived", [parsed.data.id, parsed.data.archived]);
    if (!rows[0]) throw new Error("Section not found or already in that state.");
    await client.query("INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,$2,'menu_section',$3,$4::jsonb)", [admin.id, parsed.data.archived ? "archive" : "restore", parsed.data.id, JSON.stringify({ isArchived: rows[0].is_archived, isActive: false })]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/sections"); revalidatePath("/admin/categories"); revalidatePath("/admin/menu");
  redirect("/admin/sections?updated=1");
}

export async function createCategory(formData: FormData) {
  const admin = await requireAdministrator();
  const parsed = z.object({ sectionId: z.string().uuid(), parentId: z.string().uuid().nullable(), name: z.string().trim().min(2).max(80), isActive: z.boolean() }).safeParse({
    sectionId: formData.get("sectionId"), parentId: String(formData.get("parentId") ?? "") || null, name: formData.get("name"), isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) throw new Error("Enter a category name and choose its menu section.");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows: sectionRows } = await client.query("SELECT id FROM menu_sections WHERE id=$1 AND is_archived=false", [parsed.data.sectionId]);
    if (!sectionRows[0]) throw new Error("Choose a valid menu section.");
    if (parsed.data.parentId) {
      const { rows: parentRows } = await client.query("SELECT id FROM categories WHERE id=$1 AND menu_section_id=$2 AND is_archived=false", [parsed.data.parentId, parsed.data.sectionId]);
      if (!parentRows[0]) throw new Error("Parent category must belong to the selected section.");
    }
    const slug = `${slugify(parsed.data.name)}-${crypto.randomUUID().slice(0, 8)}`;
    const { rows } = await client.query("INSERT INTO categories(menu_section_id,parent_category_id,name,slug,display_order,is_active) VALUES($1,$2,$3,$4,COALESCE((SELECT MAX(display_order)+1 FROM categories WHERE menu_section_id=$1 AND parent_category_id IS NOT DISTINCT FROM $2),1),$5) RETURNING id", [parsed.data.sectionId, parsed.data.parentId, parsed.data.name, slug, parsed.data.isActive]);
    await client.query("INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,'create','category',$2,$3::jsonb)", [admin.id, rows[0].id, JSON.stringify({ name: parsed.data.name, sectionId: parsed.data.sectionId, parentId: parsed.data.parentId, isActive: parsed.data.isActive })]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/categories");
  redirect("/admin/categories?created=1");
}

export async function setCategoryActive(formData: FormData) {
  const admin = await requireAdministrator();
  const parsed = z.object({ id: z.string().uuid(), isActive: z.boolean() }).safeParse({ id: formData.get("id"), isActive: formData.get("isActive") === "true" });
  if (!parsed.success) throw new Error("Invalid category update.");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query("UPDATE categories SET is_active=$2,updated_at=now() WHERE id=$1 AND is_archived=false RETURNING name,is_active", [parsed.data.id, parsed.data.isActive]);
    if (!rows[0]) throw new Error("Category not found or archived.");
    await client.query("INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,'publication','category',$2,$3::jsonb)", [admin.id, parsed.data.id, JSON.stringify({ isActive: rows[0].is_active })]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/categories");
  redirect("/admin/categories?updated=1");
}

export async function renameCategory(formData: FormData) {
  const admin = await requireAdministrator();
  const parsed = z.object({ id: z.string().uuid(), name: z.string().trim().min(2).max(80) }).safeParse({ id: formData.get("id"), name: formData.get("name") });
  if (!parsed.success) throw new Error("Enter a category name (2–80 characters).");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query("UPDATE categories SET name=$2,updated_at=now() WHERE id=$1 AND is_archived=false RETURNING name", [parsed.data.id, parsed.data.name]);
    if (!rows[0]) throw new Error("Category not found or archived.");
    await client.query("INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,'rename','category',$2,$3::jsonb)", [admin.id, parsed.data.id, JSON.stringify({ name: rows[0].name })]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/categories"); revalidatePath("/admin/menu");
  redirect("/admin/categories?updated=1");
}

export async function setCategoryArchived(formData: FormData) {
  const admin = await requireAdministrator();
  const parsed = z.object({ id: z.string().uuid(), archived: z.boolean() }).safeParse({ id: formData.get("id"), archived: formData.get("archived") === "true" });
  if (!parsed.success) throw new Error("Invalid category archive update.");
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query("UPDATE categories SET is_archived=$2,is_active=false,updated_at=now() WHERE id=$1 AND is_archived<>$2 RETURNING name,is_archived", [parsed.data.id, parsed.data.archived]);
    if (!rows[0]) throw new Error("Category not found or already in that state.");
    await client.query("INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,$2,'category',$3,$4::jsonb)", [admin.id, parsed.data.archived ? "archive" : "restore", parsed.data.id, JSON.stringify({ isArchived: rows[0].is_archived, isActive: false })]);
    await client.query("COMMIT");
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  revalidatePath("/"); revalidatePath("/admin/categories"); revalidatePath("/admin/menu");
  redirect("/admin/categories?updated=1");
}
