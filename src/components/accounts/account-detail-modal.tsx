"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  ClipboardCopy,
  Copy,
  DollarSign,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { getSignedScreenshotUrls } from "@/lib/screenshot-storage";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import type { Account } from "@/types/database";

export function buildDeliveryCopyText(account: Account): string {
  const fields = [...(account.category?.fields_schema ?? [])]
    .sort((a, b) => a.order - b.order)
    .filter((f) => f.include_in_copy);

  const lines: string[] = [];
  for (const field of fields) {
    const val = account.field_values?.[field.key];
    if (val === undefined || val === null || val === "") continue;
    const formatted =
      typeof val === "boolean" ? (val ? "Yes" : "No") : String(val);
    lines.push(`${field.label}: ${formatted}`);
  }
  return lines.join("\n");
}

interface AccountDetailModalProps {
  account: Account | null;
  onClose: () => void;
  canModify: boolean;
  canViewSales: boolean;
  onEdit: (account: Account) => void;
  onTrash: (account: Account) => void;
}

export function AccountDetailModal({
  account,
  onClose,
  canModify,
  canViewSales,
  onEdit,
  onTrash,
}: AccountDetailModalProps) {
  const { t, locale } = useLanguage();
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  useEffect(() => {
    setRevealed({});
    setCopiedKey(null);
    setLightboxUrl(null);
    if (!account || !account.images?.length) {
      setSignedUrls({});
      return;
    }
    getSignedScreenshotUrls(account.images.map((i) => i.storage_path)).then(
      setSignedUrls
    );
  }, [account]);

  if (!account) return null;

  const schemaFields = [...(account.category?.fields_schema ?? [])].sort(
    (a, b) => a.order - b.order
  );

  const copyValue = async (key: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedKey(key);
    toast.success(t.common.copied);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const copyForDelivery = async () => {
    const text = buildDeliveryCopyText(account);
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

  const hasSales =
    account.purchase_price !== null ||
    account.selling_price !== null ||
    Boolean(account.sold_at) ||
    Boolean(account.buyer_info) ||
    Boolean(account.sale_platform);

  const profit =
    account.purchase_price !== null && account.selling_price !== null
      ? Number(account.selling_price) - Number(account.purchase_price)
      : null;

  return (
    <>
      <Modal
        open={Boolean(account)}
        onClose={onClose}
        title={account.title}
        size="lg"
      >
        <div className="space-y-5">
          {/* Header Meta */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap">
              {account.category && (
                <div className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 px-2.5 py-1 text-xs font-bold">
                  {account.category.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={account.category.image_url}
                      alt={account.category.name}
                      className="h-5 w-5 rounded-md object-cover"
                    />
                  ) : (
                    <FolderKanban
                      className="h-4 w-4"
                      style={{ color: account.category.color || "#6366f1" }}
                    />
                  )}
                  <span>{account.category.name}</span>
                </div>
              )}
              {canViewSales && account.status && (
                <Badge hexColor={account.status.color}>
                  {locale === "ar"
                    ? account.status.name_ar
                    : account.status.name_en}
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button size="sm" variant="primary" onClick={copyForDelivery}>
                <ClipboardCopy className="h-3.5 w-3.5" />
                {t.accounts.copyForDelivery}
              </Button>
              {canModify && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      onClose();
                      onEdit(account);
                    }}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {t.common.edit}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-rose-500 hover:bg-rose-500/10"
                    onClick={() => {
                      onClose();
                      onTrash(account);
                    }}
                    title={t.accounts.moveToTrash}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Custom Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {schemaFields.map((field) => {
              const rawVal = account.field_values?.[field.key];
              const isEmpty =
                rawVal === null || rawVal === undefined || rawVal === "";
              const displayStr = isEmpty
                ? "—"
                : typeof rawVal === "boolean"
                  ? rawVal
                    ? t.common.yes
                    : t.common.no
                  : String(rawVal);

              const isPassword = field.type === "password";
              const isVisible = Boolean(revealed[field.id]);

              return (
                <div
                  key={field.id}
                  className={`rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3 space-y-1 ${
                    field.type === "textarea" ? "sm:col-span-2" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-zinc-500">
                      {field.label}
                    </span>
                    <div className="flex items-center gap-1">
                      {isPassword && !isEmpty && (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealed((p) => ({
                              ...p,
                              [field.id]: !p[field.id],
                            }))
                          }
                          className="p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                        >
                          {isVisible ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                      {!isEmpty && (
                        <button
                          type="button"
                          onClick={() => copyValue(field.id, String(rawVal))}
                          className="p-1 text-zinc-400 hover:text-indigo-500 cursor-pointer"
                          title={t.common.copy}
                        >
                          {copiedKey === field.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {field.type === "url" && !isEmpty ? (
                    <a
                      href={String(rawVal)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 break-all"
                      dir="ltr"
                    >
                      {String(rawVal)}
                      <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    </a>
                  ) : (
                    <p
                      className={`text-sm font-semibold break-all whitespace-pre-wrap ${
                        isPassword ? "font-mono" : ""
                      }`}
                      dir={
                        isPassword ||
                        field.type === "email" ||
                        field.type === "date"
                          ? "ltr"
                          : undefined
                      }
                    >
                      {isPassword && !isEmpty && !isVisible
                        ? "••••••••••••"
                        : displayStr}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Sales Info */}
          {canViewSales && hasSales && (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <DollarSign className="h-4 w-4" />
                  {t.accounts.salesSection}
                </span>
                {profit !== null && (
                  <Badge variant={profit >= 0 ? "emerald" : "rose"}>
                    {t.accounts.profit}:{" "}
                    {formatCurrency(profit, account.currency)}
                  </Badge>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-zinc-500 block">
                    {t.accounts.purchasePrice}
                  </span>
                  <span className="font-bold">
                    {formatCurrency(account.purchase_price, account.currency)}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">
                    {t.accounts.sellingPrice}
                  </span>
                  <span className="font-bold">
                    {formatCurrency(account.selling_price, account.currency)}
                  </span>
                </div>
                <div>
                  <span className="text-zinc-500 block">
                    {t.accounts.soldAt}
                  </span>
                  <span className="font-bold">
                    {formatDate(
                      account.sold_at,
                      locale === "ar" ? "ar-EG" : "en-US"
                    )}
                  </span>
                </div>
                {account.sale_platform && (
                  <div>
                    <span className="text-zinc-500 block">
                      {t.accounts.salePlatform}
                    </span>
                    <span className="font-bold">{account.sale_platform}</span>
                  </div>
                )}
                {account.buyer_info && (
                  <div className="sm:col-span-2">
                    <span className="text-zinc-500 block">
                      {t.accounts.buyerInfo}
                    </span>
                    <span className="font-bold">{account.buyer_info}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Screenshots Gallery */}
          {account.images && account.images.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-zinc-500">
                {t.accounts.screenshots} ({account.images.length})
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {account.images.map((img) => {
                  const url = signedUrls[img.storage_path];
                  return (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => url && setLightboxUrl(url)}
                      className="aspect-square rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950 hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      {url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={url}
                          alt="Account screenshot"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-xs text-zinc-400">
                          ...
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Notes */}
          {account.notes && (
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 space-y-1">
              <span className="text-[11px] font-semibold text-zinc-500">
                {t.accounts.notes}
              </span>
              <p className="text-sm whitespace-pre-wrap">{account.notes}</p>
            </div>
          )}

          {/* Creator Footer */}
          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              {t.accounts.addedBy}:{" "}
              <strong className="text-zinc-800 dark:text-zinc-200">
                {account.creator?.full_name || account.creator?.email || "—"}
              </strong>
              <VerifiedBadge profile={account.creator} size="sm" />
            </span>
            <span>
              {formatDate(
                account.created_at,
                locale === "ar" ? "ar-EG" : "en-US"
              )}
            </span>
          </div>
        </div>
      </Modal>

      {/* Lightbox Full-Screen Preview */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 end-4 h-10 w-10 rounded-full bg-white/10 text-white hover:bg-white/20 flex items-center justify-center cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxUrl}
            alt="Full screenshot"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
          />
        </div>
      )}
    </>
  );
}
