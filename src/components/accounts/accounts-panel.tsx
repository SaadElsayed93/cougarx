"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Check,
  ClipboardCopy,
  Copy,
  DollarSign,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderKanban,
  Image as ImageIcon,
  KeyRound,
  LayoutGrid,
  Loader2,
  Plus,
  Search,
  ShoppingBag,
  Table as TableIcon,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useWorkspaceRealtime } from "@/hooks/use-workspace-realtime";
import {
  exportAccountsToExcel,
  exportAccountsToJson,
} from "@/lib/export-accounts";
import { formatCurrency } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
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
  workspaceName: string;
  userId: string;
  isAdmin: boolean;
  canViewSales: boolean;
  onGoToCategories: () => void;
}

export function AccountsPanel({
  groupId,
  workspaceName,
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

  // Search, Filters & Sort (Stage 8.1-8.2)
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [creatorFilter, setCreatorFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "title" | "profit">(
    "newest"
  );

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

  // Unique creators for filter dropdown
  const creators = useMemo(() => {
    const map = new Map<string, string>();
    for (const acc of accounts) {
      if (acc.creator?.id) {
        map.set(acc.creator.id, acc.creator.full_name || acc.creator.email);
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [accounts]);

  // Filtered & Sorted Accounts
  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = accounts.filter((acc) => {
      if (categoryFilter !== "all" && acc.category_id !== categoryFilter) {
        return false;
      }
      if (canViewSales && statusFilter !== "all" && acc.status_id !== statusFilter) {
        return false;
      }
      if (creatorFilter !== "all" && acc.created_by !== creatorFilter) {
        return false;
      }
      if (!q) return true;

      if (acc.title.toLowerCase().includes(q)) return true;
      if ((acc.notes ?? "").toLowerCase().includes(q)) return true;
      if ((acc.category?.name ?? "").toLowerCase().includes(q)) return true;
      if ((acc.creator?.full_name ?? "").toLowerCase().includes(q)) return true;
      if (canViewSales) {
        if ((acc.buyer_info ?? "").toLowerCase().includes(q)) return true;
        if ((acc.sale_platform ?? "").toLowerCase().includes(q)) return true;
      }
      // Search inside ALL dynamic custom field values
      for (const val of Object.values(acc.field_values ?? {})) {
        if (val !== null && val !== undefined && String(val).toLowerCase().includes(q)) {
          return true;
        }
      }
      return false;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "oldest") return a.created_at.localeCompare(b.created_at);
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "profit" && canViewSales) {
        const pa =
          a.purchase_price !== null && a.selling_price !== null
            ? Number(a.selling_price) - Number(a.purchase_price)
            : -Infinity;
        const pb =
          b.purchase_price !== null && b.selling_price !== null
            ? Number(b.selling_price) - Number(b.purchase_price)
            : -Infinity;
        return pb - pa;
      }
      return b.created_at.localeCompare(a.created_at);
    });
  }, [
    accounts,
    searchQuery,
    categoryFilter,
    statusFilter,
    creatorFilter,
    sortBy,
    canViewSales,
  ]);

  // Workspace KPI Stats (Stage 8.3)
  const stats = useMemo(() => {
    let listed = 0;
    let sold = 0;
    let totalProfit = 0;
    let primaryCurrency = "USD";

    for (const acc of filteredAccounts) {
      const en = (acc.status?.name_en ?? "").toLowerCase();
      const ar = acc.status?.name_ar ?? "";
      if (en.includes("listed") || ar.includes("معروض")) listed++;
      if (en.includes("sold") || ar.includes("اتباع")) sold++;
      if (acc.purchase_price !== null && acc.selling_price !== null) {
        totalProfit += Number(acc.selling_price) - Number(acc.purchase_price);
        if (acc.currency) primaryCurrency = acc.currency;
      }
    }
    return {
      total: filteredAccounts.length,
      listed,
      sold,
      totalProfit,
      primaryCurrency,
    };
  }, [filteredAccounts]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    categoryFilter !== "all" ||
    (canViewSales && statusFilter !== "all") ||
    creatorFilter !== "all";

  const clearFilters = () => {
    setSearchQuery("");
    setCategoryFilter("all");
    setStatusFilter("all");
    setCreatorFilter("all");
  };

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
    <div className="space-y-5">
      {/* KPI Stats Cards (Stage 8.3) */}
      <div
        className={`grid grid-cols-2 ${canViewSales ? "lg:grid-cols-4" : "lg:grid-cols-2"} gap-3`}
      >
        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-500/12 text-indigo-500 flex items-center justify-center shrink-0">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-zinc-500">
                {t.accounts.statsTotal}
              </p>
              <p className="text-xl font-extrabold">{stats.total}</p>
            </div>
          </CardContent>
        </Card>

        {!canViewSales && (
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-purple-500/12 text-purple-500 flex items-center justify-center shrink-0">
                <FolderKanban className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold text-zinc-500">
                  {t.categories.title}
                </p>
                <p className="text-xl font-extrabold">{categories.length}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {canViewSales && (
          <>
            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-purple-500/12 text-purple-500 flex items-center justify-center shrink-0">
                  <Tag className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-zinc-500">
                    {t.accounts.statsListed}
                  </p>
                  <p className="text-xl font-extrabold">{stats.listed}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-500/12 text-emerald-500 flex items-center justify-center shrink-0">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-zinc-500">
                    {t.accounts.statsSold}
                  </p>
                  <p className="text-xl font-extrabold">{stats.sold}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4 flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-amber-500/12 text-amber-500 flex items-center justify-center shrink-0">
                  <DollarSign className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-zinc-500">
                    {t.accounts.statsProfit}
                  </p>
                  <p
                    className={`text-lg font-extrabold truncate font-mono ${
                      stats.totalProfit >= 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-500"
                    }`}
                    dir="ltr"
                  >
                    {stats.totalProfit >= 0 ? "+" : ""}
                    {formatCurrency(stats.totalProfit, stats.primaryCurrency)}
                  </p>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-500" />
            {t.accounts.title}{" "}
            <span className="text-sm font-semibold text-zinc-400">
              ({filteredAccounts.length}
              {hasActiveFilters ? ` / ${accounts.length}` : ""})
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {filteredAccounts.length > 0 && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  exportAccountsToJson(
                    filteredAccounts,
                    workspaceName,
                    canViewSales,
                    locale
                  );
                  toast.success(
                    locale === "ar"
                      ? "تم تنزيل ملف JSON!"
                      : "JSON backup downloaded!"
                  );
                }}
              >
                <Download className="h-3.5 w-3.5" />
                JSON
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  exportAccountsToExcel(
                    filteredAccounts,
                    workspaceName,
                    canViewSales,
                    locale
                  );
                  toast.success(
                    locale === "ar"
                      ? "تم تنزيل ملف Excel!"
                      : "Excel file downloaded!"
                  );
                }}
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
                Excel
              </Button>
            </>
          )}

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

      {/* Search & Filter Bar (Stage 8.1-8.2) */}
      <div className="flex flex-col md:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              locale === "ar"
                ? "ابحث باسم الأكونت، اليوزر، الإيميل، أو أي حقل..."
                : "Search by title, username, email, or any field..."
            }
            className="ps-10 h-10 text-xs sm:text-sm"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 py-1 text-xs w-36"
          >
            <option value="all">
              {t.accounts.category}: {t.common.all}
            </option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </Select>

          {canViewSales && (
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 py-1 text-xs w-36"
            >
              <option value="all">
                {t.accounts.status}: {t.common.all}
              </option>
              {statuses.map((st) => (
                <option key={st.id} value={st.id}>
                  {locale === "ar" ? st.name_ar : st.name_en}
                </option>
              ))}
            </Select>
          )}

          {creators.length > 1 && (
            <Select
              value={creatorFilter}
              onChange={(e) => setCreatorFilter(e.target.value)}
              className="h-10 py-1 text-xs w-36"
            >
              <option value="all">
                {t.accounts.addedBy}: {t.common.all}
              </option>
              {creators.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          )}

          <Select
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as "newest" | "oldest" | "title" | "profit"
              )
            }
            className="h-10 py-1 text-xs w-36"
          >
            <option value="newest">
              {locale === "ar" ? "الأحدث أولاً" : "Newest first"}
            </option>
            <option value="oldest">
              {locale === "ar" ? "الأقدم أولاً" : "Oldest first"}
            </option>
            <option value="title">
              {locale === "ar" ? "بالاسم (أ-ي)" : "Title (A-Z)"}
            </option>
            {canViewSales && (
              <option value="profit">
                {locale === "ar" ? "الأعلى ربحاً" : "Highest profit"}
              </option>
            )}
          </Select>

          {hasActiveFilters && (
            <Button size="sm" variant="ghost" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" />
              {locale === "ar" ? "مسح الفلاتر" : "Clear"}
            </Button>
          )}
        </div>
      </div>

      {/* Empty Accounts */}
      {filteredAccounts.length === 0 ? (
        <EmptyState
          icon={<KeyRound className="h-7 w-7" />}
          title={
            hasActiveFilters
              ? locale === "ar"
                ? "مفيش نتائج مطابقة للبحث"
                : "No matching accounts found"
              : t.accounts.title
          }
          description={
            hasActiveFilters
              ? locale === "ar"
                ? "جرّب تعديل كلمات البحث أو مسح الفلاتر."
                : "Try adjusting your search query or clearing filters."
              : t.accounts.noAccounts
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                {locale === "ar" ? "مسح الفلاتر" : "Clear Filters"}
              </Button>
            ) : (
              <Button
                onClick={() => {
                  setEditingAccount(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                {t.accounts.addAccount}
              </Button>
            )
          }
        />
      ) : viewMode === "grid" ? (
        /* GRID / CARDS VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredAccounts.map((acc) => {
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
                {filteredAccounts.map((acc) => {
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
