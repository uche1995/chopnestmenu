import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { getPool } from "@/db/client";

export async function getAdministrator() {
  const session = await auth();
  if (!session?.user?.id) return null;
  const { rows } = await getPool().query("SELECT id,name,email,role FROM users WHERE id=$1 AND is_active=true LIMIT 1", [session.user.id]);
  const administrator = rows[0];
  if (!administrator || !["admin", "manager"].includes(administrator.role as string)) return null;
  return administrator as { id: string; name: string; email: string; role: "admin" | "manager" };
}

export async function requireAdministrator() {
  const administrator = await getAdministrator();
  if (!administrator) redirect("/admin/login?error=access");
  return administrator;
}
