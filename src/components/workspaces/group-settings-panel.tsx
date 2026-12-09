"use client";

import React, { useState } from "react";
import { Camera, LogOut, Save, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { uploadPublicAvatar } from "@/lib/image-upload";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/modal";
import type { Group } from "@/types/database";

interface GroupSettingsPanelProps {
  group: Group;
  currentUserId: string;
  isAdmin: boolean;
  onUpdated: () => void;
  onLeftOrDeleted: () => void;
}

export function GroupSettingsPanel({
  group,
  currentUserId,
  isAdmin,
  onUpdated,
  onLeftOrDeleted,
}: GroupSettingsPanelProps) {
  const { t, locale } = useLanguage();
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(group.avatar_url);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [leaveOpen, setLeaveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [dangerLoading, setDangerLoading] = useState(false);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isAdmin) return;
    setUploading(true);
    try {
      const url = await uploadPublicAvatar(
        `groups/${group.id}/avatar.webp`,
        file
      );
      const supabase = createClient();
      const { error } = await supabase
        .from("groups")
        .update({ avatar_url: url })
        .eq("id", group.id);
      if (error) throw error;
      setAvatarUrl(url);
      onUpdated();
      toast.success(
        locale === "ar" ? "تم تحديث صورة الجروب" : "Group avatar updated"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !name.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("groups")
        .update({
          name: name.trim(),
          description: description.trim() || null,
        })
        .eq("id", group.id);
      if (error) throw error;
      onUpdated();
      toast.success(
        locale === "ar" ? "تم حفظ إعدادات الجروب" : "Group settings saved"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleLeave = async () => {
    setDangerLoading(true);
    try {
      const supabase = createClient();
      // Check if user is the only admin
      if (isAdmin) {
        const { count } = await supabase
          .from("group_members")
          .select("id", { count: "exact", head: true })
          .eq("group_id", group.id)
          .eq("role", "admin");
        if ((count ?? 0) <= 1) {
          toast.error(
            locale === "ar"
              ? "أنت الأدمن الوحيد — رقّي عضو آخر لأدمن الأول أو احذف الجروب"
              : "You are the only admin — promote another member first or delete the group"
          );
          setLeaveOpen(false);
          return;
        }
      }

      const { error } = await supabase
        .from("group_members")
        .delete()
        .eq("group_id", group.id)
        .eq("user_id", currentUserId);
      if (error) throw error;

      toast.success(
        locale === "ar" ? "تمت مغادرة الجروب" : "You left the group"
      );
      setLeaveOpen(false);
      onLeftOrDeleted();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Leave failed");
    } finally {
      setDangerLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!isAdmin) return;
    setDangerLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("groups")
        .delete()
        .eq("id", group.id);
      if (error) throw error;
      toast.success(
        locale === "ar" ? "تم حذف الجروب نهائياً" : "Group deleted permanently"
      );
      setDeleteOpen(false);
      onLeftOrDeleted();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDangerLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      {isAdmin && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-bold">{t.nav.settings}</h2>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center gap-4">
              <div className="relative">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarUrl}
                    alt={group.name}
                    className="h-18 w-18 rounded-2xl object-cover border border-zinc-200 dark:border-zinc-700"
                  />
                ) : (
                  <div className="h-18 w-18 rounded-2xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                    <Users className="h-8 w-8" />
                  </div>
                )}
                <label className="absolute -bottom-1.5 -end-1.5 h-8 w-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-md hover:bg-indigo-500 cursor-pointer">
                  <Camera className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
              </div>
              <div>
                <p className="font-bold text-sm">{group.name}</p>
                <p className="text-xs text-zinc-500">
                  {t.workspaces.groupAvatar}
                </p>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <Label htmlFor="editGroupName">{t.workspaces.groupName}</Label>
                <Input
                  id="editGroupName"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="editGroupDesc">
                  {t.workspaces.groupDescription}
                </Label>
                <Textarea
                  id="editGroupDesc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <Button type="submit" loading={saving}>
                <Save className="h-4 w-4" />
                {t.common.save}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Danger Zone */}
      <Card className="border-rose-500/30">
        <CardHeader>
          <h2 className="text-sm font-bold text-rose-600 dark:text-rose-400">
            {locale === "ar" ? "منطقة الخطر" : "Danger Zone"}
          </h2>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">{t.workspaces.leaveGroup}</p>
              <p className="text-xs text-zinc-500">
                {locale === "ar"
                  ? "ستفقد الوصول لأكونتات هذا الجروب حتى تتم إضافتك مجدداً."
                  : "You will lose access to this group's accounts until re-invited."}
              </p>
            </div>
            <Button variant="outline" onClick={() => setLeaveOpen(true)}>
              <LogOut className="h-4 w-4" />
              {t.workspaces.leaveGroup}
            </Button>
          </div>

          {isAdmin && (
            <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                  {t.workspaces.deleteGroup}
                </p>
                <p className="text-xs text-zinc-500">
                  {locale === "ar"
                    ? "سيتم حذف الجروب وكل الأكونتات والكاتجوري بداخله نهائياً بدون رجعة."
                    : "Permanently deletes this group and all accounts, categories, and logs inside it."}
                </p>
              </div>
              <Button variant="danger" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" />
                {t.common.delete}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        onConfirm={handleLeave}
        loading={dangerLoading}
        title={t.workspaces.leaveGroup}
        description={
          locale === "ar"
            ? `هل أنت متأكد من مغادرة جروب "${group.name}"؟`
            : `Are you sure you want to leave "${group.name}"?`
        }
        confirmLabel={t.workspaces.leaveGroup}
        cancelLabel={t.common.cancel}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        loading={dangerLoading}
        title={t.workspaces.deleteGroup}
        description={
          locale === "ar"
            ? `تحذير: سيتم حذف جروب "${group.name}" وكل ما بداخله نهائياً!`
            : `Warning: "${group.name}" and all its data will be permanently deleted!`
        }
        confirmLabel={t.workspaces.deleteGroup}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
