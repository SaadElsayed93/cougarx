"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Loader2,
  Plus,
  Star,
  Tags,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useWorkspaceRealtime } from "@/hooks/use-workspace-realtime";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import type { AccountStatus } from "@/types/database";

const STATUS_COLORS = [
  "#3b82f6",
  "#06b6d4",
  "#a855f7",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#6366f1",
  "#64748b",
];

interface StatusesPanelProps {
  groupId: string;
  isAdmin: boolean;
}

export function StatusesPanel({ groupId, isAdmin }: StatusesPanelProps) {
  const { t, locale } = useLanguage();
  const [statuses, setStatuses] = useState<AccountStatus[]>([]);
  const [loading, setLoading] = useState(true);

  // Add/Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AccountStatus | null>(null);
  const [nameAr, setNameAr] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [color, setColor] = useState("#3b82f6");
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<AccountStatus | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadStatuses = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("statuses")
      .select("*")
      .eq("group_id", groupId)
      .order("sort_order", { ascending: true });

    if (error) {
      toast.error(error.message);
    } else {
      setStatuses((data ?? []) as AccountStatus[]);
    }
    setLoading(false);
  }, [groupId]);

  useEffect(() => {
    loadStatuses();
  }, [loadStatuses]);

  useWorkspaceRealtime(groupId, ["statuses"], loadStatuses);

  const openCreate = () => {
    setEditing(null);
    setNameAr("");
    setNameEn("");
    setColor("#3b82f6");
    setIsDefault(false);
    setModalOpen(true);
  };

  const openEdit = (st: AccountStatus) => {
    setEditing(st);
    setNameAr(st.name_ar);
    setNameEn(st.name_en);
    setColor(st.color);
    setIsDefault(st.is_default);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameAr.trim() || !nameEn.trim()) return;
    setSaving(true);
    try {
      const supabase = createClient();

      if (isDefault) {
        await supabase
          .from("statuses")
          .update({ is_default: false })
          .eq("group_id", groupId);
      }

      if (editing) {
        const { error } = await supabase
          .from("statuses")
          .update({
            name_ar: nameAr.trim(),
            name_en: nameEn.trim(),
            color,
            is_default: isDefault,
          })
          .eq("id", editing.id);
        if (error) throw error;
        toast.success(
          locale === "ar" ? "تم تحديث الحالة!" : "Status updated!"
        );
      } else {
        const nextOrder =
          statuses.length > 0
            ? Math.max(...statuses.map((s) => s.sort_order)) + 1
            : 1;
        const { error } = await supabase.from("statuses").insert({
          group_id: groupId,
          name_ar: nameAr.trim(),
          name_en: nameEn.trim(),
          color,
          sort_order: nextOrder,
          is_default: isDefault,
        });
        if (error) throw error;
        toast.success(
          locale === "ar" ? "تم إضافة الحالة الجديدة!" : "Status added!"
        );
      }

      setModalOpen(false);
      await loadStatuses();
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ||
        (err instanceof Error ? err.message : "Save failed");
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const swapIdx = index + direction;
    if (swapIdx < 0 || swapIdx >= statuses.length) return;
    const a = statuses[index];
    const b = statuses[swapIdx];

    const supabase = createClient();
    await Promise.all([
      supabase
        .from("statuses")
        .update({ sort_order: b.sort_order })
        .eq("id", a.id),
      supabase
        .from("statuses")
        .update({ sort_order: a.sort_order })
        .eq("id", b.id),
    ]);
    await loadStatuses();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("statuses")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;
      toast.success(locale === "ar" ? "تم حذف الحالة" : "Status deleted");
      setDeleteTarget(null);
      await loadStatuses();
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ||
        (err instanceof Error ? err.message : "Delete failed");
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Tags className="h-5 w-5 text-indigo-500" />
            {t.statuses.title}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {isAdmin
              ? locale === "ar"
                ? "أضف أو عدّل حالات الأكونتات وألوانها وترتيبها بحرية."
                : "Add, edit, color-code, and reorder account statuses freely."
              : locale === "ar"
                ? "تعديل الحالات متاح للأدمن فقط في الجروب."
                : "Only group admins can modify statuses."}
          </p>
        </div>

        {isAdmin && (
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {t.statuses.addStatus}
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0 divide-y divide-zinc-200 dark:divide-zinc-800">
          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
            </div>
          ) : (
            statuses.map((st, index) => (
              <div
                key={st.id}
                className="flex items-center justify-between gap-3 px-5 py-4"
              >
                <div className="flex items-center gap-3 flex-wrap min-w-0">
                  <Badge hexColor={st.color}>
                    {locale === "ar" ? st.name_ar : st.name_en}
                  </Badge>
                  <span className="text-xs text-zinc-500">
                    {locale === "ar" ? st.name_en : st.name_ar}
                  </span>
                  {st.is_default && (
                    <Badge variant="amber" className="text-[11px]">
                      <Star className="h-3 w-3 fill-amber-500" />
                      {t.statuses.defaultStatus}
                    </Badge>
                  )}
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={index === 0}
                      onClick={() => handleMove(index, -1)}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      disabled={index === statuses.length - 1}
                      onClick={() => handleMove(index, 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEdit(st)}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-rose-500 hover:bg-rose-500/10"
                      onClick={() => setDeleteTarget(st)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editing ? t.common.edit : t.statuses.addStatus}
        size="sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex justify-center py-2">
            <Badge hexColor={color} className="text-sm px-3.5 py-1">
              {(locale === "ar" ? nameAr : nameEn) ||
                (locale === "ar" ? "معاينة الحالة" : "Status Preview")}
            </Badge>
          </div>

          <div>
            <Label htmlFor="stAr">{t.statuses.nameAr}</Label>
            <Input
              id="stAr"
              required
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder="مثال: محجوز لعميل"
            />
          </div>

          <div>
            <Label htmlFor="stEn">{t.statuses.nameEn}</Label>
            <Input
              id="stEn"
              required
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder="e.g. Reserved"
              dir="ltr"
            />
          </div>

          <div>
            <Label>{t.statuses.color}</Label>
            <div className="flex items-center gap-2 flex-wrap pt-1">
              {STATUS_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  className={`h-7 w-7 rounded-full cursor-pointer transition-transform ${
                    color === swatch
                      ? "scale-110 ring-2 ring-offset-2 ring-indigo-500 dark:ring-offset-zinc-900"
                      : "opacity-80 hover:opacity-100"
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-7 w-9 rounded cursor-pointer border-0 bg-transparent"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>{t.statuses.defaultStatus}</span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setModalOpen(false)}
              disabled={saving}
            >
              {t.common.cancel}
            </Button>
            <Button type="submit" loading={saving}>
              {t.common.save}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={t.common.delete}
        description={
          locale === "ar"
            ? `هل أنت متأكد من حذف الحالة "${deleteTarget?.name_ar}"؟`
            : `Are you sure you want to delete status "${deleteTarget?.name_en}"?`
        }
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
