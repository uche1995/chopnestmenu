import { createHash } from "node:crypto";
import { z } from "zod";
import { getAdministrator } from "@/lib/permissions";
import { getPool } from "@/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return new Response(null, { status: 404 });
  const { rows } = await getPool().query("SELECT mime_type,image_data,file_size,visibility,updated_at FROM media_assets WHERE id=$1", [id]);
  const asset = rows[0] as { mime_type: string; image_data: Buffer; file_size: number; visibility: "public" | "private"; updated_at: Date } | undefined;
  if (!asset) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const isPrivate = asset.visibility === "private";
  if (isPrivate && !(await getAdministrator())) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const etag = `"${createHash("sha256").update(asset.image_data).digest("hex")}"`;
  const cacheControl = isPrivate ? "private, no-store" : "public, max-age=3600, stale-while-revalidate=3600";
  const headers = new Headers({
    "Content-Type": asset.mime_type,
    "Content-Length": String(asset.file_size),
    "Cache-Control": cacheControl,
    ETag: etag,
    "Last-Modified": asset.updated_at.toUTCString(),
    "X-Content-Type-Options": "nosniff",
  });
  if (request.headers.get("if-none-match")?.split(",").map((value) => value.trim()).includes(etag)) return new Response(null, { status: 304, headers });
  return new Response(asset.image_data as unknown as BodyInit, { status: 200, headers });
}
