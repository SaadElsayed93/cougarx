"use client";

import React, { useEffect, useState } from "react";
import { Check, Download, FolderKanban, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useLanguage } from "@/components/providers/language-provider";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { Category, Group, GroupRole } from "@/types/database";

interface ImportCategoriesModalProps {
  open: boolean;
  onClose: () => void;
  targetGroupId: string;
  allWorkspaces: (Group & { role: GroupRole })[];
  onImported: () => void;
}

export function ImportCategoriesModal({
  open,
  onClose,
  targetGroupId,
  allWorkspaces,
  onImported,
}: ImportCategoriesModalProps) {
  const { t, locale } = useLanguage();
  const sourceOptions = allWorkspaces.filter((w) => w.id !== targetGroupId);

  const [sourceGroupId, setSourceGroupId] = useState<string>("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loadingCats, setLoadingCats] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const first = sourceOptions[0]?.id ?? "";
    setSourceGroupId(first);
    setSelectedIds([]);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || !sourceGroupId) {
      setCategories([]);
      return;
    }
    const loadSourceCategories = async () => {
      setLoadingCats(true);
      const supabase = createClient();
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .eq("group_id", sourceGroupId)
        .order("created_at", { ascending: true });

      if (error) {
        toast.error(error.message);
      } else {
        setCategories((data ?? []) as Category[]);
      }
      setSelectedIds([]);
      setLoadingCats(false);
    };
    loadSourceCategories();
  }, [open, sourceGroupId]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === categories.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(categories.map((c) => c.id));
    }
  };

  const handleImport = async () => {
    if (!sourceGroupId || selectedIds.length === 0) return;
    setImporting(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc(
        "import_categories_from_group",
        {
          p_source_group_id: sourceGroupId,
          p_target_group_id: targetGroupId,
          p_category_ids: selectedIds,
        }
      );
      if (error) throw error;
      toast.success(
        locale === "ar"
          ? `تم استيراد ${data} كاتجوري بنجاح (فاضية بدون أكونتات)!`
          : `Imported ${data} categories cleanly (zero accounts copied)!`
      );
      onImported();
      onClose();
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ||
        (err instanceof Error ? err.message : "Import failed");
      toast.error(msg);
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !importing && onClose()}
      title={t.categories.importCategories}
      description={t.categories.importDescription}
      size="md"
    >
      {sourceOptions.length === 0 ? (
        <div className="py-8 text-center text-sm text-zinc-500">
          {locale === "ar"
            ? "لا توجد جروبات أو مساحات أخرى للاستيراد منها حالياً."
            : "You don't belong to any other workspaces to import from yet."}
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <Label htmlFor="sourceWorkspace">
              {locale === "ar" ? "اختر الجروب المصدر" : "Select Source Group"}
            </Label>
            <Select
              id="sourceWorkspace"
              value={sourceGroupId}
              onChange={(e) => setSourceGroupId(e.target.value)}
            >
              {sourceOptions.map((ws) => (
                <option key={ws.id} value={ws.id}>
                  {ws.is_personal ? t.nav.personalVault : ws.name}
                </option>
              ))}
            </Select>
          </div>

          {loadingCats ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
            </div>
          ) : categories.length === 0 ? (
            <div className="py-8 text-center text-sm text-zinc-500 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-800">
              {locale === "ar"
                ? "لا توجد كاتجوري داخل هذه المساحة."
                : "No categories found in this workspace."}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-500">
                  {locale === "ar"
                    ? `تم اختيار ${selectedIds.length} من ${categories.length}`
                    : `Selected ${selectedIds.length} of ${categories.length}`}
                </span>
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {selectedIds.length === categories.length
                    ? locale === "ar"
                      ? "إلغاء الكل"
                      : "Deselect all"
                    : locale === "ar"
                      ? "تحديد الكل"
                      : "Select all"}
                </button>
              </div>

              <div className="max-h-64 overflow-y-auto space-y-2 pe-1">
                {categories.map((cat) => {
                  const checked = selectedIds.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleSelect(cat.id)}
                      className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border text-start transition-all cursor-pointer ${
                        checked
                          ? "border-indigo-500 bg-indigo-500/8"
                          : "border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {cat.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={cat.image_url}
                            alt={cat.name}
                            className="h-10 w-10 rounded-xl object-cover shrink-0 border border-zinc-200 dark:border-zinc-700"
                          />
                        ) : (
                          <div
                            className="h-10 w-10 rounded-xl flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: cat.color || "#6366f1" }}
                          >
                            <FolderKanban className="h-5 w-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-sm truncate">
                            {cat.name}
                          </p>
                          <Badge variant="default" className="mt-0.5">
                            {(cat.fields_schema ?? []).length}{" "}
                            {locale === "ar" ? "حقول" : "fields"}
                          </Badge>
                        </div>
                      </div>
                      <div
                        className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                          checked
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "border-zinc-300 dark:border-zinc-700"
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <Button variant="outline" onClick={onClose} disabled={importing}>
              {t.common.cancel}
            </Button>
            <Button
              onClick={handleImport}
              loading={importing}
              disabled={selectedIds.length === 0}
            >
              <Download className="h-4 w-4" />
              {t.categories.importCategories} ({selectedIds.length})
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
