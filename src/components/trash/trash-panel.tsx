"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  FolderKanban,
  Loader2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { deleteAccountScreenshot } from "@/lib/screenshot-storage";
import { useWorkspaceRealtime } from "@/hooks/use-workspace-realtime";
import { formatDateTime } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/modal";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import type { Account } from "@/types/database";

interface TrashPanelProps {
  groupId: string;
  userId: string;
  isAdmin: boolean;
}

export function TrashPanel({ groupId, userId, isAdmin }: TrashPanelProps) {
  const { t, locale } = useLanguage();
  const [items, setItems] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Account | null>(null);
  const [emptyOpen, setEmptyOpen] = useState(false);
  const [emptying, setEmptying] = useState(false);

  const loadTrash = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("accounts")
      .select(
        "*, category:categories(*), status:statuses(*), images:account_images(*), creator:profiles!accounts_created_by_fkey(*)"
      )
      .eq("group_id", groupId)
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false });

    if (error) {
      toast.error(error.message);
    } else {
      setItems((data ?? []) as Account[]);
    }
    setLoading(false);
  }, [groupId]);

  useEffect(() => {
    setLoading(true);
    loadTrash();
  }, [loadTrash]);

  useWorkspaceRealtime(groupId, ["accounts"], loadTrash);

  const handleRestore = async (acc: Account) => {
    setBusyId(acc.id);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("accounts")
        .update({
          deleted_at: null,
          deleted_by: null,
          updated_by: userId,
        })
        .eq("id", acc.id);
      if (error) throw error;
      toast.success(
        locale === "ar"
          ? `تم استرجاع "${acc.title}" بنجاح!`
          : `Restored "${acc.title}"!`
      );
      await loadTrash();
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ||
        (err instanceof Error ? err.message : "Restore failed");
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!deleteTarget || !isAdmin) return;
    setBusyId(deleteTarget.id);
    try {
      // Remove screenshots from storage first
      for (const img of deleteTarget.images ?? []) {
        await deleteAccountScreenshot(img.storage_path);
      }
      const supabase = createClient();
      const { error } = await supabase
        .from("accounts")
        .delete()
        .eq("id", deleteTarget.id);
      if (error) throw error;
      toast.success(
        locale === "ar" ? "تم الحذف نهائياً" : "Permanently deleted"
      );
      setDeleteTarget(null);
      await loadTrash();
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ||
        (err instanceof Error ? err.message : "Delete failed");
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleEmptyTrash = async () => {
    if (!isAdmin) return;
    setEmptying(true);
    try {
      for (const acc of items) {
        for (const img of acc.images ?? []) {
          await deleteAccountScreenshot(img.storage_path);
        }
      }
      const supabase = createClient();
      const { error } = await supabase.rpc("empty_group_trash", {
        p_group_id: groupId,
      });
      if (error) throw error;
      toast.success(
        locale === "ar" ? "تم تفريغ سلة المحذوفات" : "Trash emptied"
      );
      setEmptyOpen(false);
      await loadTrash();
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ||
        (err instanceof Error ? err.message : "Failed");
      toast.error(msg);
    } finally {
      setEmptying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Trash2 className="h-5 w-5 text-rose-500" />
            {t.nav.trash} ({items.length})
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {locale === "ar"
              ? "يمكنك استرجاع الأكونتات المحذوفة، والحذف النهائي متاح للأدمن فقط."
              : "Restore deleted accounts anytime. Permanent deletion is restricted to admins."}
          </p>
        </div>

        {isAdmin && items.length > 0 && (
          <Button variant="danger" size="sm" onClick={() => setEmptyOpen(true)}>
            <Trash2 className="h-4 w-4" />
            {t.accounts.emptyTrash}
          </Button>
        )}
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Trash2 className="h-7 w-7" />}
          title={t.nav.trash}
          description={
            locale === "ar"
              ? "سلة المحذوفات فارغة تماماً."
              : "Trash is completely empty."
          }
        />
      ) : (
        <Card>
          <CardContent className="p-0 divide-y divide-zinc-200 dark:divide-zinc-800">
            {items.map((acc) => {
              const canRestore = isAdmin || acc.created_by === userId;
              return (
                <div
                  key={acc.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {acc.category?.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={acc.category.image_url}
                        alt={acc.category.name}
                        className="h-10 w-10 rounded-xl object-cover shrink-0 opacity-75"
                      />
                    ) : (
                      <div
                        className="h-10 w-10 rounded-xl flex items-center justify-center text-white shrink-0 opacity-75"
                        style={{
                          backgroundColor: acc.category?.color || "#6366f1",
                        }}
                      >
                        <FolderKanban className="h-5 w-5" />
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm truncate">
                          {acc.title}
                        </span>
                        {acc.category && (
                          <Badge variant="default" className="text-[11px]">
                            {acc.category.name}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-zinc-500 mt-0.5 flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          {acc.creator?.full_name || acc.creator?.email}
                          <VerifiedBadge profile={acc.creator} size="sm" />
                        </span>
                        <span>•</span>
                        <span>
                          {formatDateTime(
                            acc.deleted_at,
                            locale === "ar" ? "ar-EG" : "en-US"
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {canRestore && (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={busyId === acc.id}
                        onClick={() => handleRestore(acc)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {t.accounts.restore}
                      </Button>
                    )}
                    {isAdmin && (
                      <Button
                        size="sm"
                        variant="danger"
                        loading={busyId === acc.id}
                        onClick={() => setDeleteTarget(acc)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t.accounts.deleteForever}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handlePermanentDelete}
        loading={busyId === deleteTarget?.id}
        title={t.accounts.deleteForever}
        description={
          locale === "ar"
            ? `سيتم حذف "${deleteTarget?.title}" وصوره نهائياً بدون إمكانية الاسترجاع.`
            : `"${deleteTarget?.title}" and its screenshots will be permanently deleted.`
        }
        confirmLabel={t.accounts.deleteForever}
        cancelLabel={t.common.cancel}
      />

      <ConfirmDialog
        open={emptyOpen}
        onClose={() => setEmptyOpen(false)}
        onConfirm={handleEmptyTrash}
        loading={emptying}
        title={t.accounts.emptyTrash}
        description={
          locale === "ar"
            ? `سيتم حذف جميع الأكونتات في السلة (${items.length}) نهائياً!`
            : `All ${items.length} trashed accounts will be permanently deleted!`
        }
        confirmLabel={t.accounts.emptyTrash}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
