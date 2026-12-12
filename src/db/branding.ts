import "server-only";
import { getPool } from "@/db/client";

export async function getBrandLogoId() {
  const { rows } = await getPool().query("SELECT logo_image_id FROM restaurant_settings WHERE id=1");
  return (rows[0]?.logo_image_id as string | null | undefined) ?? null;
}
