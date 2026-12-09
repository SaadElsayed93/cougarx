"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Download,
  Edit3,
  FolderKanban,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useWorkspaceRealtime } from "@/hooks/use-workspace-realtime";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/modal";
import { CategoryFormModal } from "./category-form-modal";
import { ImportCategoriesModal } from "./import-categories-modal";
import type { Category, Group, GroupRole } from "@/types/database";

interface CategoriesPanelProps {
  groupId: string;
  userId: string;
  isAdmin: boolean;
  allWorkspaces: (Group & { role: GroupRole })[];
}

export function CategoriesPanel({
  groupId,
  userId,
  isAdmin,
  allWorkspaces,
}: CategoriesPanelProps) {
  const { t, locale } = useLanguage();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("categories")
      .select("*")
      .eq("group_id", groupId)
      .order("created_at", { ascending: true });

    if (error) {
      toast.error(error.message);
    } else {
      setCategories((data ?? []) as Category[]);
    }
    setLoading(false);
  }, [groupId]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  useWorkspaceRealtime(groupId, ["categories"], loadCategories);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("categories")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;
      toast.success(
        locale === "ar" ? "تم حذف الكاتجوري" : "Category deleted"
      );
      setDeleteTarget(null);
      await loadCategories();
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ||
        (err instanceof Error ? err.message : "Delete failed");
      toast.error(
        msg.includes("foreign key")
          ? locale === "ar"
            ? "لا يمكن حذف كاتجوري عليها أكونتات — احذف أو انقل الأكونتات الأول"
            : "Cannot delete a category that still has accounts"
          : msg
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold">{t.categories.title}</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {locale === "ar"
              ? "الكاتجوري موحّدة داخل المساحة — أي كاتجوري جديدة يقدر كل أعضاء الجروب يستخدموها فوراً."
              : "Unified across this workspace — any new category is immediately available to all members."}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {allWorkspaces.length > 1 && (
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Download className="h-4 w-4" />
              {t.categories.importCategories}
            </Button>
          )}
          <Button
            onClick={() => {
              setEditingCategory(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            {t.categories.addCategory}
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-7 w-7" />}
          title={t.categories.title}
          description={t.categories.noCategories}
          action={
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <Button
                onClick={() => {
                  setEditingCategory(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                {t.categories.addCategory}
              </Button>
              {allWorkspaces.length > 1 && (
                <Button variant="outline" onClick={() => setImportOpen(true)}>
                  <Download className="h-4 w-4" />
                  {t.categories.importCategories}
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {categories.map((cat) => {
            const fields = [...(cat.fields_schema ?? [])].sort(
              (a, b) => a.order - b.order
            );
            return (
              <Card
                key={cat.id}
                className="hover:border-indigo-500/40 transition-colors"
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {cat.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={cat.image_url}
                          alt={cat.name}
                          className="h-12 w-12 rounded-2xl object-cover shrink-0 border border-zinc-200 dark:border-zinc-700"
                        />
                      ) : (
                        <div
                          className="h-12 w-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
                          style={{ backgroundColor: cat.color || "#6366f1" }}
                        >
                          <FolderKanban className="h-6 w-6" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="font-extrabold text-base truncate">
                          {cat.name}
                        </h3>
                        {cat.description && (
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1">
                            {cat.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => {
                            setEditingCategory(cat);
                            setFormOpen(true);
                          }}
                          title={t.common.edit}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-rose-500 hover:bg-rose-500/10"
                          onClick={() => setDeleteTarget(cat)}
                          title={t.common.delete}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {fields.map((f) => (
                      <Badge key={f.id} variant="default" className="text-[11px]">
                        {f.label}
                        {f.required && <span className="text-rose-500">*</span>}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <CategoryFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        groupId={groupId}
        userId={userId}
        editingCategory={editingCategory}
        onSaved={loadCategories}
      />

      <ImportCategoriesModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        targetGroupId={groupId}
        allWorkspaces={allWorkspaces}
        onImported={loadCategories}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={deleting}
        title={t.common.delete}
        description={
          locale === "ar"
            ? `هل أنت متأكد من حذف كاتجوري "${deleteTarget?.name}"؟`
            : `Are you sure you want to delete category "${deleteTarget?.name}"?`
        }
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
