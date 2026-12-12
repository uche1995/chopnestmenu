"use client";

import Image from "next/image";
import { useState } from "react";

export function ImageUploader() {
  const [imageId, setImageId] = useState("");
  const [altText, setAltText] = useState("");
  const [preview, setPreview] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function upload(file: File | undefined) {
    setImageId(""); setPreview("");
    if (!file) return;
    setBusy(true); setStatus("Optimizing and uploading image…");
    try {
      const data = new FormData(); data.set("file", file); data.set("altText", altText);
      const response = await fetch("/api/uploads", { method: "POST", body: data });
      const result = await response.json() as { id?: string; url?: string; error?: string };
      if (!response.ok || !result.id || !result.url) throw new Error(result.error || "Upload failed. Try again.");
      setImageId(result.id); setPreview(result.url); setStatus("Image uploaded and ready to save.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Upload failed. Try again.");
    } finally { setBusy(false); }
  }

  return <fieldset className="grid gap-3 rounded-xl border border-gray-200 p-3 sm:col-span-2">
    <legend className="px-1 text-sm font-medium">Menu image <span className="font-normal text-gray-500">(optional)</span></legend>
    {preview && <Image src={preview} alt={altText || "Uploaded menu photo preview"} width={320} height={200} unoptimized className="max-h-48 w-full rounded-xl object-cover" />}
    <label className="text-sm">Image alt text<input value={altText} onChange={(event) => setAltText(event.target.value)} maxLength={200} className="mt-1 min-h-11 w-full rounded-xl border border-gray-300 px-3" /></label>
    <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-dashed border-gray-400 px-3 text-center text-sm font-medium">{busy ? "Uploading…" : preview ? "Replace image" : "Choose JPEG, PNG or WebP · up to 5 MB"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => void upload(event.target.files?.[0])} className="sr-only" /></label>
    <input type="hidden" name="imageId" value={imageId} /><input type="hidden" name="imageAltText" value={altText} />
    <p aria-live="polite" className="text-xs text-gray-600">{status}</p>
  </fieldset>;
}
