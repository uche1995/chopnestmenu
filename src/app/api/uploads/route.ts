import { createHash } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";
import { getAdministrator } from "@/lib/permissions";
import { getPool } from "@/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const maxOriginalBytes = 5 * 1024 * 1024;
const maxOptimizedBytes = 200 * 1024;
const metadataLimit = z.object({ altText: z.string().trim().max(200).optional().default("") });

export async function POST(request: Request) {
  const administrator = await getAdministrator();
  if (!administrator) return Response.json({ error: "Sign in as an administrator to upload images." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const appUrl = process.env.APP_URL;
  if (!appUrl) return Response.json({ error: "Image uploads are not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  try {
    if (new URL(request.headers.get("origin") ?? "").origin !== new URL(appUrl).origin) return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "Request origin is not allowed." }, { status: 403, headers: { "Cache-Control": "no-store" } }); }
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > maxOriginalBytes + 32 * 1024) return Response.json({ error: "Images must be 5 MB or smaller." }, { status: 413 });
  let form: FormData;
  try { form = await request.formData(); } catch { return Response.json({ error: "Upload form could not be read." }, { status: 400 }); }
  const file = form.get("file");
  const alt = metadataLimit.safeParse({ altText: form.get("altText") ?? "" });
  if (!(file instanceof File) || !alt.success) return Response.json({ error: "Choose a valid image and provide alt text under 200 characters." }, { status: 400 });
  if (file.size < 1 || file.size > maxOriginalBytes) return Response.json({ error: "Images must be 5 MB or smaller." }, { status: 413 });
  if (!new Set(["image/jpeg", "image/png", "image/webp"]).has(file.type)) return Response.json({ error: "Upload a JPEG, PNG or WebP image." }, { status: 415 });
  const input = Buffer.from(await file.arrayBuffer());
  if (input.byteLength !== file.size) return Response.json({ error: "Image upload was incomplete." }, { status: 400 });
  let stage: "processing" | "storage" = "processing";
  try {
    const processor = sharp(input, { limitInputPixels: 25_000_000, failOn: "error", animated: false });
    const metadata = await processor.metadata();
    const expectedFormat = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" }[file.type];
    if (metadata.format !== expectedFormat || !metadata.width || !metadata.height || metadata.width * metadata.height > 25_000_000) return Response.json({ error: "Image content is invalid or too large to process." }, { status: 400 });
    let optimized: Buffer | undefined;
    for (const size of [800, 720, 640]) {
      for (const quality of [75, 65, 55, 45]) {
        const candidate = await sharp(input, { limitInputPixels: 25_000_000, failOn: "error", animated: false }).rotate().resize(size, size, { fit: "inside", withoutEnlargement: true }).webp({ quality, effort: 5 }).toBuffer();
        if (candidate.byteLength <= maxOptimizedBytes) { optimized = candidate; break; }
      }
      if (optimized) break;
    }
    if (!optimized) return Response.json({ error: "This image could not be compressed within the 200 KB limit. Choose a smaller image." }, { status: 422 });
    const resultMetadata = await sharp(optimized).metadata();
    const id = crypto.randomUUID();
    stage = "storage";
    const client = await getPool().connect();
    try {
      await client.query("BEGIN");
      await client.query("INSERT INTO media_assets(id,file_name,mime_type,image_data,file_size,width,height,alt_text,visibility) VALUES($1,$2,'image/webp',$3,$4,$5,$6,$7,'public')", [id, `${id}.webp`, optimized, optimized.byteLength, resultMetadata.width, resultMetadata.height, alt.data.altText || null]);
      await client.query("INSERT INTO audit_logs(administrator_id,action,entity_type,entity_id,new_value) VALUES($1,'upload','media_asset',$2,$3::jsonb)", [administrator.id, id, JSON.stringify({ fileName: `${id}.webp`, byteLength: optimized.byteLength, width: resultMetadata.width, height: resultMetadata.height })]);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }
    const etag = `"${createHash("sha256").update(optimized).digest("hex")}"`;
    return Response.json({ id, url: `/api/images/${id}`, etag, width: resultMetadata.width, height: resultMetadata.height, size: optimized.byteLength }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: stage === "processing" ? "Image processing failed. Check that the file is a valid JPEG, PNG or WebP." : "Image could not be saved. Please try again." }, { status: stage === "processing" ? 400 : 503, headers: { "Cache-Control": "no-store" } });
  }
}
