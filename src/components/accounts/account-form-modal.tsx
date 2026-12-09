"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  DollarSign,
  Eye,
  EyeOff,
  ImagePlus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import {
  deleteAccountScreenshot,
  getSignedScreenshotUrls,
  uploadAccountScreenshot,
} from "@/lib/screenshot-storage";
import { useLanguage } from "@/components/providers/language-provider";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type {
  Account,
  AccountImage,
  AccountStatus,
  Category,
} from "@/types/database";

interface AccountFormModalProps {
  open: boolean;
  onClose: () => void;
  groupId: string;
  userId: string;
  categories: Category[];
  statuses: AccountStatus[];
  canViewSales: boolean;
  editingAccount?: Account | null;
  onSaved: () => void;
}

const CURRENCIES = ["USD", "EGP", "EUR", "SAR", "AED", "GBP"];

export function AccountFormModal({
  open,
  onClose,
  groupId,
  userId,
  categories,
  statuses,
  canViewSales,
  editingAccount,
  onSaved,
}: AccountFormModalProps) {
  const { t, locale } = useLanguage();

  const [categoryId, setCategoryId] = useState("");
  const [statusId, setStatusId] = useState("");
  const [title, setTitle] = useState("");
  const [fieldValues, setFieldValues] = useState<
    Record<string, string | number | boolean | null>
  >({});
  const [revealedPasswords, setRevealedPasswords] = useState<
    Record<string, boolean>
  >({});
  const [notes, setNotes] = useState("");

  // Optional Sales section
  const [salesOpen, setSalesOpen] = useState(false);
  const [purchasePrice, setPurchasePrice] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [soldAt, setSoldAt] = useState("");
  const [buyerInfo, setBuyerInfo] = useState("");
  const [salePlatform, setSalePlatform] = useState("");

  // Screenshots
  const [existingImages, setExistingImages] = useState<
    (AccountImage & { signedUrl?: string })[]
  >([]);
  const [removedImageIds, setRemovedImageIds] = useState<string[]>([]);
  const [newFiles, setNewFiles] = useState<{ file: File; preview: string }[]>(
    []
  );

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;

    if (editingAccount) {
      setCategoryId(editingAccount.category_id);
      setStatusId(editingAccount.status_id ?? "");
      setTitle(editingAccount.title);
      setFieldValues({ ...(editingAccount.field_values ?? {}) });
      setNotes(editingAccount.notes ?? "");

      const hasSales =
        editingAccount.purchase_price !== null ||
        editingAccount.selling_price !== null ||
        Boolean(editingAccount.sold_at) ||
        Boolean(editingAccount.buyer_info) ||
        Boolean(editingAccount.sale_platform);
      setSalesOpen(hasSales);
      setPurchasePrice(
        editingAccount.purchase_price !== null
          ? String(editingAccount.purchase_price)
          : ""
      );
      setSellingPrice(
        editingAccount.selling_price !== null
          ? String(editingAccount.selling_price)
          : ""
      );
      setCurrency(editingAccount.currency || "USD");
      setSoldAt(
        editingAccount.sold_at ? editingAccount.sold_at.slice(0, 10) : ""
      );
      setBuyerInfo(editingAccount.buyer_info ?? "");
      setSalePlatform(editingAccount.sale_platform ?? "");
      setRemovedImageIds([]);
      setNewFiles([]);
      setRevealedPasswords({});

      const imgs = editingAccount.images ?? [];
      setExistingImages(imgs);
      if (imgs.length > 0) {
        getSignedScreenshotUrls(imgs.map((i) => i.storage_path)).then((map) => {
          setExistingImages(
            imgs.map((i) => ({ ...i, signedUrl: map[i.storage_path] }))
          );
        });
      }
    } else {
      const defaultCat = categories[0]?.id ?? "";
      const defaultSt =
        statuses.find((s) => s.is_default)?.id ?? statuses[0]?.id ?? "";
      setCategoryId(defaultCat);
      setStatusId(defaultSt);
      setTitle("");
      setFieldValues({});
      setNotes("");
      setSalesOpen(false);
      setPurchasePrice("");
      setSellingPrice("");
      setCurrency("USD");
      setSoldAt("");
      setBuyerInfo("");
      setSalePlatform("");
      setExistingImages([]);
      setRemovedImageIds([]);
      setNewFiles([]);
      setRevealedPasswords({});
    }
  }, [open, editingAccount, categories, statuses]);

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const schemaFields = [...(selectedCategory?.fields_schema ?? [])].sort(
    (a, b) => a.order - b.order
  );

  const parsedBuy = purchasePrice !== "" ? Number(purchasePrice) : null;
  const parsedSell = sellingPrice !== "" ? Number(sellingPrice) : null;
  const profit =
    parsedBuy !== null &&
    parsedSell !== null &&
    !Number.isNaN(parsedBuy) &&
    !Number.isNaN(parsedSell)
      ? parsedSell - parsedBuy
      : null;

  const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const mapped = files.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setNewFiles((prev) => [...prev, ...mapped]);
    e.target.value = "";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId || !title.trim()) return;

    setSaving(true);
    try {
      const supabase = createClient();
      const payload = {
        group_id: groupId,
        category_id: categoryId,
        status_id: statusId || null,
        title: title.trim(),
        field_values: fieldValues,
        notes: notes.trim() || null,
        purchase_price: parsedBuy,
        selling_price: parsedSell,
        currency,
        sold_at: soldAt ? new Date(soldAt).toISOString() : null,
        buyer_info: buyerInfo.trim() || null,
        sale_platform: salePlatform.trim() || null,
        updated_by: userId,
      };

      let accountId = editingAccount?.id;

      if (editingAccount) {
        const { error } = await supabase
          .from("accounts")
          .update(payload)
          .eq("id", editingAccount.id);
        if (error) throw error;
      } else {
        const { data: created, error } = await supabase
          .from("accounts")
          .insert({
            ...payload,
            created_by: userId,
          })
          .select("id")
          .single();
        if (error || !created) throw error ?? new Error("Create failed");
        accountId = created.id;
      }

      // Delete removed screenshots
      if (removedImageIds.length > 0) {
        const toRemove = existingImages.filter((i) =>
          removedImageIds.includes(i.id)
        );
        for (const img of toRemove) {
          await deleteAccountScreenshot(img.storage_path);
          await supabase.from("account_images").delete().eq("id", img.id);
        }
      }

      // Upload new screenshots
      if (accountId && newFiles.length > 0) {
        for (const item of newFiles) {
          const { storagePath } = await uploadAccountScreenshot(
            groupId,
            accountId,
            item.file
          );
          const { error: imgErr } = await supabase
            .from("account_images")
            .insert({
              account_id: accountId,
              group_id: groupId,
              storage_path: storagePath,
              url: storagePath,
              created_by: userId,
            });
          if (imgErr) throw imgErr;
        }
      }

      toast.success(
        editingAccount
          ? locale === "ar"
            ? "تم تحديث الأكونت بنجاح!"
            : "Account updated!"
          : locale === "ar"
            ? "تم حفظ الأكونت بنجاح!"
            : "Account saved!"
      );
      onSaved();
      onClose();
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ||
        (err instanceof Error ? err.message : "Save failed");
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => !saving && onClose()}
      title={
        editingAccount ? t.accounts.editAccount : t.accounts.addAccount
      }
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Core Info */}
        <div
          className={`grid grid-cols-1 ${canViewSales ? "sm:grid-cols-2" : ""} gap-4`}
        >
          <div>
            <Label htmlFor="accCategory">{t.accounts.category}</Label>
            <Select
              id="accCategory"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </div>

          {canViewSales && (
            <div>
              <Label htmlFor="accStatus">{t.accounts.status}</Label>
              <Select
                id="accStatus"
                value={statusId}
                onChange={(e) => setStatusId(e.target.value)}
              >
                <option value="">—</option>
                {statuses.map((st) => (
                  <option key={st.id} value={st.id}>
                    {locale === "ar" ? st.name_ar : st.name_en}
                  </option>
                ))}
              </Select>
            </div>
          )}
        </div>

        <div>
          <Label htmlFor="accTitle">{t.accounts.accountTitle}</Label>
          <Input
            id="accTitle"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              locale === "ar"
                ? "مثال: Roblox Korblox #14 أو فيسبوك الشخصي"
                : "e.g. Roblox Korblox #14 or Personal Facebook"
            }
          />
        </div>

        {/* Dynamic Category Custom Fields */}
        {schemaFields.length > 0 && (
          <div className="space-y-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {selectedCategory?.name} — {t.categories.customFields}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {schemaFields.map((field) => {
                const rawVal = fieldValues[field.key];
                const strVal =
                  rawVal === null || rawVal === undefined ? "" : String(rawVal);

                if (field.type === "textarea") {
                  return (
                    <div key={field.id} className="sm:col-span-2">
                      <Label>
                        {field.label}
                        {field.required && (
                          <span className="text-rose-500 ms-1">*</span>
                        )}
                      </Label>
                      <Textarea
                        required={field.required}
                        value={strVal}
                        onChange={(e) =>
                          setFieldValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                      />
                    </div>
                  );
                }

                if (field.type === "checkbox") {
                  return (
                    <div
                      key={field.id}
                      className="flex items-center pt-5"
                    >
                      <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(rawVal)}
                          onChange={(e) =>
                            setFieldValues((prev) => ({
                              ...prev,
                              [field.key]: e.target.checked,
                            }))
                          }
                          className="h-4 w-4 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>{field.label}</span>
                      </label>
                    </div>
                  );
                }

                if (field.type === "select") {
                  return (
                    <div key={field.id}>
                      <Label>
                        {field.label}
                        {field.required && (
                          <span className="text-rose-500 ms-1">*</span>
                        )}
                      </Label>
                      <Select
                        required={field.required}
                        value={strVal}
                        onChange={(e) =>
                          setFieldValues((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                      >
                        <option value="">—</option>
                        {(field.options ?? []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </Select>
                    </div>
                  );
                }

                if (field.type === "password") {
                  const visible = Boolean(revealedPasswords[field.id]);
                  return (
                    <div key={field.id}>
                      <Label>
                        {field.label}
                        {field.required && (
                          <span className="text-rose-500 ms-1">*</span>
                        )}
                      </Label>
                      <div className="relative">
                        <Input
                          type={visible ? "text" : "password"}
                          required={field.required}
                          value={strVal}
                          onChange={(e) =>
                            setFieldValues((prev) => ({
                              ...prev,
                              [field.key]: e.target.value,
                            }))
                          }
                          className="pe-10 font-mono"
                          dir="ltr"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedPasswords((prev) => ({
                              ...prev,
                              [field.id]: !prev[field.id],
                            }))
                          }
                          className="absolute top-1/2 -translate-y-1/2 end-3 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 cursor-pointer"
                        >
                          {visible ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                }

                return (
                  <div key={field.id}>
                    <Label>
                      {field.label}
                      {field.required && (
                        <span className="text-rose-500 ms-1">*</span>
                      )}
                    </Label>
                    <Input
                      type={
                        field.type === "number"
                          ? "number"
                          : field.type === "date"
                            ? "date"
                            : field.type === "email"
                              ? "email"
                              : field.type === "url"
                                ? "url"
                                : "text"
                      }
                      required={field.required}
                      value={strVal}
                      onChange={(e) =>
                        setFieldValues((prev) => ({
                          ...prev,
                          [field.key]: e.target.value,
                        }))
                      }
                      dir={
                        field.type === "email" ||
                        field.type === "url" ||
                        field.type === "date"
                          ? "ltr"
                          : undefined
                      }
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Screenshots Upload */}
        <div className="space-y-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center justify-between">
            <Label className="mb-0">{t.accounts.screenshots}</Label>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">
              <ImagePlus className="h-4 w-4" />
              {t.accounts.uploadScreenshots}
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleAddFiles}
                className="hidden"
              />
            </label>
          </div>

          {(existingImages.filter((i) => !removedImageIds.includes(i.id))
            .length > 0 ||
            newFiles.length > 0) && (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {existingImages
                .filter((i) => !removedImageIds.includes(i.id))
                .map((img) => (
                  <div
                    key={img.id}
                    className="relative group aspect-square rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950"
                  >
                    {img.signedUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={img.signedUrl}
                        alt="Screenshot"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex items-center justify-center text-[10px] text-zinc-400">
                        Loading...
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setRemovedImageIds((prev) => [...prev, img.id])
                      }
                      className="absolute top-1.5 end-1.5 h-6 w-6 rounded-lg bg-rose-600/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}

              {newFiles.map((item, idx) => (
                <div
                  key={idx}
                  className="relative group aspect-square rounded-xl overflow-hidden border border-indigo-500/40 bg-zinc-100 dark:bg-zinc-950"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.preview}
                    alt="New screenshot"
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setNewFiles((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute top-1.5 end-1.5 h-6 w-6 rounded-lg bg-zinc-900/80 text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Optional Sales & Business Section (Only for authorized role) */}
        {canViewSales && (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <button
            type="button"
            onClick={() => setSalesOpen((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 bg-zinc-50 dark:bg-zinc-950/60 text-sm font-bold cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
          >
            <span className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-emerald-500" />
              {t.accounts.salesSection}
            </span>
            <div className="flex items-center gap-2">
              {profit !== null && (
                <Badge variant={profit >= 0 ? "emerald" : "rose"}>
                  {t.accounts.profit}: {profit >= 0 ? "+" : ""}
                  {profit.toFixed(2)} {currency}
                </Badge>
              )}
              {salesOpen ? (
                <ChevronUp className="h-4 w-4 text-zinc-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-zinc-400" />
              )}
            </div>
          </button>

          {salesOpen && (
            <div className="p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-zinc-200 dark:border-zinc-800">
              <div>
                <Label htmlFor="purchasePrice">{t.accounts.purchasePrice}</Label>
                <Input
                  id="purchasePrice"
                  type="number"
                  step="0.01"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  placeholder="0.00"
                  dir="ltr"
                />
              </div>
              <div>
                <Label htmlFor="sellingPrice">{t.accounts.sellingPrice}</Label>
                <Input
                  id="sellingPrice"
                  type="number"
                  step="0.01"
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  placeholder="0.00"
                  dir="ltr"
                />
              </div>
              <div>
                <Label htmlFor="currency">{t.accounts.currency}</Label>
                <Select
                  id="currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="soldAt">{t.accounts.soldAt}</Label>
                <Input
                  id="soldAt"
                  type="date"
                  value={soldAt}
                  onChange={(e) => setSoldAt(e.target.value)}
                  dir="ltr"
                />
              </div>
              <div>
                <Label htmlFor="salePlatform">{t.accounts.salePlatform}</Label>
                <Input
                  id="salePlatform"
                  value={salePlatform}
                  onChange={(e) => setSalePlatform(e.target.value)}
                  placeholder="Eldorado / G2G / Discord"
                />
              </div>
              <div>
                <Label htmlFor="buyerInfo">{t.accounts.buyerInfo}</Label>
                <Input
                  id="buyerInfo"
                  value={buyerInfo}
                  onChange={(e) => setBuyerInfo(e.target.value)}
                  placeholder={locale === "ar" ? "اسم أو يوزر العميل" : "Buyer username/ID"}
                />
              </div>
            </div>
          )}
          </div>
        )}

        {/* Internal Notes */}
        <div>
          <Label htmlFor="accNotes">
            {t.accounts.notes}{" "}
            <span className="text-zinc-400 font-normal">
              ({t.common.optional})
            </span>
          </Label>
          <Textarea
            id="accNotes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="min-h-[64px]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            {t.common.cancel}
          </Button>
          <Button type="submit" loading={saving}>
            {t.common.save}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
