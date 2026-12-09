"use client";

import { createClient } from "@/lib/supabase/client";
import { compressImage } from "@/lib/image-upload";

export async function uploadAccountScreenshot(
  groupId: string,
  accountId: string,
  file: File
): Promise<{ storagePath: string }> {
  const supabase = createClient();
  const optimized = await compressImage(file, 0.7, 1920);
  const ext = optimized.type === "image/webp" ? "webp" : file.name.split(".").pop() || "png";
  const storagePath = `${groupId}/${accountId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;

  const { error } = await supabase.storage
    .from("cougarx-screenshots")
    .upload(storagePath, optimized, {
      upsert: false,
      contentType: optimized.type || "image/webp",
    });

  if (error) throw error;
  return { storagePath };
}

export async function deleteAccountScreenshot(storagePath: string): Promise<void> {
  const supabase = createClient();
  await supabase.storage.from("cougarx-screenshots").remove([storagePath]);
}

export async function getSignedScreenshotUrls(
  paths: string[]
): Promise<Record<string, string>> {
  if (paths.length === 0) return {};
  const supabase = createClient();
  const { data, error } = await supabase.storage
    .from("cougarx-screenshots")
    .createSignedUrls(paths, 60 * 60); // 1 hour signed URL

  if (error || !data) return {};
  const map: Record<string, string> = {};
  for (const item of data) {
    if (item.path && item.signedUrl) {
      map[item.path] = item.signedUrl;
    }
  }
  return map;
}
