"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Check,
  ClipboardCopy,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  FolderKanban,
  Image as ImageIcon,
  KeyRound,
  LayoutGrid,
  Loader2,
  Plus,
  Table as TableIcon,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useWorkspaceRealtime } from "@/hooks/use-workspace-realtime";
import { formatCurrency } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/modal";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { AccountFormModal } from "./account-form-modal";
import {
  AccountDetailModal,
  buildDeliveryCopyText,
} from "./account-detail-modal";
import type { Account, AccountStatus, Category } from "@/types/database";

interface AccountsPanelProps {
  groupId: string;
  userId: string;
  isAdmin: boolean;
  canViewSales: boolean;
  onGoToCategories: () => void;
}

export function AccountsPanel({
  groupId,
  userId,
  isAdmin,
  canViewSales,
  onGoToCategories,
}: AccountsPanelProps) {
  const { t, locale } = useLanguage();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [statuses, setStatuses] = useState<AccountStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [detailAccount, setDetailAccount] = useState<Account | null>(null);
  const [trashTarget, setTrashTarget] = useState<Account | null>(null);
  const [trashing, setTrashing] = useState(false);

  // Per-card password visibility & copy feedback
  const [revealedMap, setRevealedMap] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const supabase = createClient();
    const [catRes, stRes, accRes] = await Promise.all([
      supabase
        .from("categories")
        .select("*")
        .eq("group_id", groupId)
        .order("created_at", { ascending: true }),
      supabase
        .from("statuses")
        .select("*")
        .eq("group_id", groupId)
        .order("sort_order", { ascending: true }),
      supabase
        .from("accounts")
        .select(
          "*, category:categories(*), status:statuses(*), images:account_images(*), creator:profiles!accounts_created_by_fkey(*)"
        )
        .eq("group_id", groupId)
        .is("deleted_at", null)
        .order("created_at", { ascending: false }),
    ]);

    if (catRes.error) toast.error(catRes.error.message);
    if (stRes.error) toast.error(stRes.error.message);
    if (accRes.error) toast.error(accRes.error.message);

    setCategories((catRes.data ?? []) as Category[]);
    setStatuses((stRes.data ?? []) as AccountStatus[]);
    setAccounts((accRes.data ?? []) as Account[]);
    setLoading(false);
  }, [groupId]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData]);

  useWorkspaceRealtime(
    groupId,
    ["accounts", "account_images", "categories", "statuses"],
    loadData
  );

  const canModify = (acc: Account) => isAdmin || acc.created_by === userId;

  const handleQuickStatusChange = async (
    account: Account,
    nextStatusId: string
  ) => {
    const supabase = createClient();
    const { error } = await supabase
      .from("accounts")
      .update({
        status_id: nextStatusId || null,
        updated_by: userId,
      })
      .eq("id", account.id);

    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(
      locale === "ar" ? "تم تحديث الحالة!" : "Status updated!"
    );
    await loadData();
  };

  const handleConfirmTrash = async () => {
    if (!trashTarget) return;
    setTrashing(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("accounts")
        .update({
          deleted_at: new Date().toISOString(),
          deleted_by: userId,
          updated_by: userId,
        })
        .eq("id", trashTarget.id);
      if (error) throw error;
      toast.success(
        locale === "ar"
          ? "تم نقل الأكونت لسلة المحذوفات"
          : "Account moved to Trash"
      );
      setTrashTarget(null);
      await loadData();
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ||
        (err instanceof Error ? err.message : "Trash failed");
      toast.error(msg);
    } finally {
      setTrashing(false);
    }
  };

  const copyField = async (id: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedId(id);
    toast.success(t.common.copied);
    setTimeout(() => setCopiedId(null), 1400);
  };

  const copyDelivery = async (acc: Account) => {
    const text = buildDeliveryCopyText(acc);
    if (!text) {
      toast.info(
        locale === "ar"
          ? "مفيش حقول محددة للنسخ للعميل"
          : "No delivery fields configured"
      );
      return;
    }
    await navigator.clipboard.writeText(text);
    toast.success(t.accounts.deliveryCopied);
  };

  if (loading) {
    return (
      <div className="py-16 flex justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (categories.length === 0) {
    return (
      <EmptyState
        icon={<FolderKanban className="h-7 w-7" />}
        title={
          locale === "ar"
            ? "ابدأ بإضافة أول كاتجوري!"
            : "Create Your First Category First!"
        }
        description={t.categories.noCategories}
        action={
          <Button onClick={onGoToCategories}>
            <Plus className="h-4 w-4" />
            {t.categories.addCategory}
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-500" />
            {t.accounts.title} ({accounts.length})
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-xl border border-zinc-200 dark:border-zinc-800 p-1 bg-white dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                viewMode === "grid"
                  ? "bg-indigo-600 text-white"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              {t.accounts.gridView}
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                viewMode === "table"
                  ? "bg-indigo-600 text-white"
                  : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              {t.accounts.tableView}
            </button>
          </div>

          <Button
            onClick={() => {
              setEditingAccount(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            {t.accounts.addAccount}
          </Button>
        </div>
      </div>

      {/* Empty Accounts */}
      {accounts.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="h-7 w-7" />}
          title={t.accounts.title}
          description={t.accounts.noAccounts}
          action={
            <Button
              onClick={() => {
                setEditingAccount(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              {t.accounts.addAccount}
            </Button>
          }
        />
      ) : viewMode === "grid" ? (
        /* GRID / CARDS VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {accounts.map((acc) => {
            const modifiable = canModify(acc);
            const previewFields = [...(acc.category?.fields_schema ?? [])]
              .sort((a, b) => a.order - b.order)
              .slice(0, 3);
            const profit =
              acc.purchase_price !== null && acc.selling_price !== null
                ? Number(acc.selling_price) - Number(acc.purchase_price)
                : null;

            return (
              <Card
                key={acc.id}
                className="flex flex-col hover:border-indigo-500/40 transition-colors"
              >
                <CardContent className="p-4 flex-1 flex flex-col gap-3.5">
                  {/* Card Top: Category + Title + Status */}
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailAccount(acc)}
                      className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer group"
                    >
                      {acc.category?.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={acc.category.image_url}
                          alt={acc.category.name}
                          className="h-10 w-10 rounded-xl object-cover shrink-0 border border-zinc-200 dark:border-zinc-700"
                        />
                      ) : (
                        <div
                          className="h-10 w-10 rounded-xl flex items-center justify-center text-white shrink-0"
                          style={{
                            backgroundColor: acc.category?.color || "#6366f1",
                          }}
                        >
                          <FolderKanban className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="font-extrabold text-sm truncate group-hover:text-indigo-500 transition-colors">
                          {acc.title}
                        </h3>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {acc.category?.name}
                        </p>
                      </div>
                    </button>

                    {/* Quick Status Switcher or Badge (only if canViewSales) */}
                    {canViewSales &&
                      (modifiable ? (
                        <select
                          value={acc.status_id ?? ""}
                          onChange={(e) =>
                            handleQuickStatusChange(acc, e.target.value)
                          }
                          style={
                            acc.status?.color
                              ? {
                                  backgroundColor: `${acc.status.color}20`,
                                  color: acc.status.color,
                                  borderColor: `${acc.status.color}4d`,
                                }
                              : undefined
                          }
                          className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold cursor-pointer focus:outline-none max-w-[125px] truncate bg-zinc-100 dark:bg-zinc-800"
                        >
                          <option value="">—</option>
                          {statuses.map((st) => (
                            <option
                              key={st.id}
                              value={st.id}
                              className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                            >
                              {locale === "ar" ? st.name_ar : st.name_en}
                            </option>
                          ))}
                        </select>
                      ) : (
                        acc.status && (
                          <Badge hexColor={acc.status.color}>
                            {locale === "ar"
                              ? acc.status.name_ar
                              : acc.status.name_en}
                          </Badge>
                        )
                      ))}
                  </div>

                  {/* Quick Field Preview Rows with 1-Click Copy */}
                  <div className="space-y-1.5 flex-1">
                    {previewFields.map((field) => {
                      const val = acc.field_values?.[field.key];
                      if (val === undefined || val === null || val === "") {
                        return null;
                      }
                      const str =
                        typeof val === "boolean"
                          ? val
                            ? t.common.yes
                            : t.common.no
                          : String(val);
                      const rowKey = `${acc.id}_${field.id}`;
                      const isPass = field.type === "password";
                      const visible = Boolean(revealedMap[rowKey]);

                      return (
                        <div
                          key={field.id}
                          className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200/70 dark:border-zinc-800/80 px-2.5 py-1.5 text-xs"
                        >
                          <div className="min-w-0 flex items-center gap-1.5">
                            <span className="text-zinc-400 shrink-0">
                              {field.label}:
                            </span>
                            <span
                              className={`font-semibold truncate ${
                                isPass ? "font-mono" : ""
                              }`}
                              dir={isPass ? "ltr" : undefined}
                            >
                              {isPass && !visible ? "••••••••" : str}
                            </span>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {isPass && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedMap((p) => ({
                                    ...p,
                                    [rowKey]: !p[rowKey],
                                  }))
                                }
                                className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                              >
                                {visible ? (
                                  <EyeOff className="h-3.5 w-3.5" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => copyField(rowKey, str)}
                              className="p-1 text-zinc-400 hover:text-indigo-500 cursor-pointer"
                              title={t.common.copy}
                            >
                              {copiedId === rowKey ? (
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Badges Row (Screenshots, Profit) */}
                  {(Boolean(acc.images?.length) ||
                    (canViewSales && profit !== null)) && (
                    <div className="flex items-center gap-2 flex-wrap">
                      {acc.images && acc.images.length > 0 && (
                        <Badge variant="default" className="text-[11px]">
                          <ImageIcon className="h-3 w-3" />
                          {acc.images.length}
                        </Badge>
                      )}
                      {canViewSales && profit !== null && (
                        <Badge
                          variant={profit >= 0 ? "emerald" : "rose"}
                          className="text-[11px]"
                        >
                          {profit >= 0 ? "+" : ""}
                          {formatCurrency(profit, acc.currency)}
                        </Badge>
                      )}
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="pt-2.5 border-t border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500 truncate">
                      <span className="truncate">
                        {acc.creator?.full_name || acc.creator?.email}
                      </span>
                      <VerifiedBadge profile={acc.creator} size="sm" />
                    </span>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="h-7 px-2 text-[11px]"
                        onClick={() => copyDelivery(acc)}
                        title={t.accounts.copyForDelivery}
                      >
                        <ClipboardCopy className="h-3 w-3" />
                        {t.accounts.copyForDelivery}
                      </Button>
                      {modifiable && (
                        <>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => {
                              setEditingAccount(acc);
                              setFormOpen(true);
                            }}
                            title={t.common.edit}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-rose-500 hover:bg-rose-500/10"
                            onClick={() => setTrashTarget(acc)}
                            title={t.accounts.moveToTrash}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-950/70 border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500">
                <tr>
                  <th className="text-start px-4 py-3 font-semibold">
                    {t.accounts.accountTitle}
                  </th>
                  <th className="text-start px-4 py-3 font-semibold">
                    {t.accounts.category}
                  </th>
                  {canViewSales && (
                    <>
                      <th className="text-start px-4 py-3 font-semibold">
                        {t.accounts.status}
                      </th>
                      <th className="text-start px-4 py-3 font-semibold">
                        {t.accounts.profit}
                      </th>
                    </>
                  )}
                  <th className="text-start px-4 py-3 font-semibold">
                    {t.accounts.addedBy}
                  </th>
                  <th className="text-end px-4 py-3 font-semibold">
                    {t.common.actions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {accounts.map((acc) => {
                  const modifiable = canModify(acc);
                  const profit =
                    acc.purchase_price !== null && acc.selling_price !== null
                      ? Number(acc.selling_price) - Number(acc.purchase_price)
                      : null;

                  return (
                    <tr
                      key={acc.id}
                      className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/50 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setDetailAccount(acc)}
                          className="font-bold hover:text-indigo-500 transition-colors cursor-pointer text-start"
                        >
                          {acc.title}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-600 dark:text-zinc-300">
                        {acc.category?.name}
                      </td>
                      {canViewSales && (
                        <>
                          <td className="px-4 py-3">
                            {acc.status ? (
                              <Badge hexColor={acc.status.color}>
                                {locale === "ar"
                                  ? acc.status.name_ar
                                  : acc.status.name_en}
                              </Badge>
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs font-mono">
                            {profit !== null ? (
                              <span
                                className={
                                  profit >= 0
                                    ? "text-emerald-600 dark:text-emerald-400 font-bold"
                                    : "text-rose-500 font-bold"
                                }
                              >
                                {profit >= 0 ? "+" : ""}
                                {formatCurrency(profit, acc.currency)}
                              </span>
                            ) : (
                              "—"
                            )}
                          </td>
                        </>
                      )}
                      <td className="px-4 py-3 text-xs">
                        <span className="inline-flex items-center gap-1">
                          {acc.creator?.full_name || acc.creator?.email}
                          <VerifiedBadge profile={acc.creator} size="sm" />
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => copyDelivery(acc)}
                            title={t.accounts.copyForDelivery}
                          >
                            <ClipboardCopy className="h-3.5 w-3.5" />
                          </Button>
                          {modifiable && (
                            <>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                onClick={() => {
                                  setEditingAccount(acc);
                                  setFormOpen(true);
                                }}
                                title={t.common.edit}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 text-rose-500 hover:bg-rose-500/10"
                                onClick={() => setTrashTarget(acc)}
                                title={t.accounts.moveToTrash}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modals */}
      <AccountFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        groupId={groupId}
        userId={userId}
        categories={categories}
        statuses={statuses}
        canViewSales={canViewSales}
        editingAccount={editingAccount}
        onSaved={loadData}
      />

      <AccountDetailModal
        account={detailAccount}
        onClose={() => setDetailAccount(null)}
        canModify={detailAccount ? canModify(detailAccount) : false}
        canViewSales={canViewSales}
        onEdit={(acc) => {
          setEditingAccount(acc);
          setFormOpen(true);
        }}
        onTrash={(acc) => setTrashTarget(acc)}
      />

      <ConfirmDialog
        open={Boolean(trashTarget)}
        onClose={() => setTrashTarget(null)}
        onConfirm={handleConfirmTrash}
        loading={trashing}
        title={t.accounts.moveToTrash}
        description={
          locale === "ar"
            ? `سيتم نقل "${trashTarget?.title}" إلى سلة المحذوفات ويمكنك استرجاعه لاحقاً.`
            : `"${trashTarget?.title}" will be moved to Trash and can be restored later.`
        }
        confirmLabel={t.accounts.moveToTrash}
        cancelLabel={t.common.cancel}
      />
    </div>
  );
}
