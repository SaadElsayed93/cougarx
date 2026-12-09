"use client";

import React, { useState } from "react";
import { Upload, Users } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { uploadPublicAvatar } from "@/lib/image-upload";
import { useLanguage } from "@/components/providers/language-provider";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import type { Group } from "@/types/database";

interface CreateGroupModalProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  onCreated: (group: Group) => void;
}

export function CreateGroupModal({
  open,
  onClose,
  userId,
  onCreated,
}: CreateGroupModalProps) {
  const { t, locale } = useLanguage();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const reset = () => {
    setName("");
    setDescription("");
    setAvatarFile(null);
    setPreviewUrl(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: created, error } = await supabase
        .from("groups")
        .insert({
          name: name.trim(),
          description: description.trim() || null,
          is_personal: false,
          owner_id: userId,
        })
        .select("*")
        .single();

      if (error || !created) {
        throw error ?? new Error("Failed to create group");
      }

      let finalGroup = created as Group;

      if (avatarFile) {
        try {
          const url = await uploadPublicAvatar(
            `groups/${created.id}/avatar.webp`,
            avatarFile
          );
          const { data: updated } = await supabase
            .from("groups")
            .update({ avatar_url: url })
            .eq("id", created.id)
            .select("*")
            .single();
          if (updated) finalGroup = updated as Group;
        } catch (uploadErr) {
          console.error("Group avatar upload warning:", uploadErr);
        }
      }

      toast.success(
        locale === "ar"
          ? `تم إنشاء جروب "${finalGroup.name}" بنجاح!`
          : `Group "${finalGroup.name}" created!`
      );
      reset();
      onCreated(finalGroup);
      onClose();
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ||
        (err instanceof Error ? err.message : "Create failed");
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!loading) {
          reset();
          onClose();
        }
      }}
      title={t.workspaces.createGroupTitle}
      size="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-4">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewUrl}
              alt="Group preview"
              className="h-16 w-16 rounded-2xl object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
            />
          ) : (
            <div className="h-16 w-16 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
              <Users className="h-7 w-7" />
            </div>
          )}
          <div className="space-y-1">
            <Label className="mb-0">{t.workspaces.groupAvatar}</Label>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              {locale === "ar" ? "اختر صورة (اختياري)" : "Choose image (optional)"}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div>
          <Label htmlFor="groupName">{t.workspaces.groupName}</Label>
          <Input
            id="groupName"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={
              locale === "ar"
                ? "مثال: فريق بيع أكونتات روبلوكس"
                : "e.g. Roblox Accounts Team"
            }
          />
        </div>

        <div>
          <Label htmlFor="groupDesc">
            {t.workspaces.groupDescription}{" "}
            <span className="text-zinc-400 font-normal">
              ({t.common.optional})
            </span>
          </Label>
          <Textarea
            id="groupDesc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              locale === "ar"
                ? "وصف قصير لشغل الجروب..."
                : "Short description of this workspace..."
            }
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            variant="outline"
            onClick={() => {
              reset();
              onClose();
            }}
            disabled={loading}
          >
            {t.common.cancel}
          </Button>
          <Button type="submit" loading={loading}>
            {t.common.create}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
