"use client";

import imageCompression from "browser-image-compression";
import { createClient } from "@/lib/supabase/client";

export async function compressImage(
  file: File,
  maxSizeMB = 0.6,
  maxWidthOrHeight = 1600
): Promise<File> {
  if (file.type === "image/svg+xml" || file.type === "image/gif") {
    return file;
  }
  try {
    const compressed = await imageCompression(file, {
      maxSizeMB,
      maxWidthOrHeight,
      useWebWorker: true,
      fileType: "image/webp",
    });
    return compressed;
  } catch {
    return file;
  }
}

export async function uploadPublicAvatar(
  path: string,
  file: File
): Promise<string> {
  const supabase = createClient();
  const optimized = await compressImage(file, 0.3, 512);
  const { error } = await supabase.storage
    .from("cougarx-avatars")
    .upload(path, optimized, {
      upsert: true,
      contentType: optimized.type || "image/webp",
    });
  if (error) throw error;

  const { data } = supabase.storage.from("cougarx-avatars").getPublicUrl(path);
  return `${data.publicUrl}?t=${Date.now()}`;
}
