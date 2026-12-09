"use client";

import * as XLSX from "xlsx";
import type { Account } from "@/types/database";

function sanitizeFilename(name: string): string {
  return (
    name
      .trim()
      .replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g, "_")
      .replace(/^_+|_+$/g, "") || "cougarx_export"
  );
}

function buildFlatRows(
  accounts: Account[],
  canViewSales: boolean,
  locale: "ar" | "en"
) {
  return accounts.map((acc) => {
    const row: Record<string, string | number | boolean> = {
      Title: acc.title,
      Category: acc.category?.name ?? "",
    };

    if (canViewSales) {
      row.Status = acc.status
        ? locale === "ar"
          ? acc.status.name_ar
          : acc.status.name_en
        : "";
    }

    // Dynamic custom fields labeled cleanly
    const schema = [...(acc.category?.fields_schema ?? [])].sort(
      (a, b) => a.order - b.order
    );
    const seenKeys = new Set<string>();
    for (const field of schema) {
      seenKeys.add(field.key);
      const val = acc.field_values?.[field.key];
      row[field.label] =
        val === null || val === undefined
          ? ""
          : typeof val === "boolean"
            ? val
              ? "Yes"
              : "No"
            : String(val);
    }

    // Include any preserved legacy field keys not in current schema
    for (const [k, v] of Object.entries(acc.field_values ?? {})) {
      if (!seenKeys.has(k) && v !== null && v !== undefined && v !== "") {
        row[k] = String(v);
      }
    }

    if (canViewSales) {
      const buy = acc.purchase_price;
      const sell = acc.selling_price;
      const profit =
        buy !== null && sell !== null ? Number(sell) - Number(buy) : "";
      row["Purchase Price"] = buy ?? "";
      row["Selling Price"] = sell ?? "";
      row["Profit"] = profit;
      row["Currency"] = acc.currency || "USD";
      row["Sold Date"] = acc.sold_at ? acc.sold_at.slice(0, 10) : "";
      row["Platform"] = acc.sale_platform ?? "";
      row["Buyer"] = acc.buyer_info ?? "";
    }

    row["Notes"] = acc.notes ?? "";
    row["Added By"] = acc.creator?.full_name || acc.creator?.email || "";
    row["Created At"] = acc.created_at.slice(0, 19).replace("T", " ");

    return row;
  });
}

export function exportAccountsToJson(
  accounts: Account[],
  workspaceName: string,
  canViewSales: boolean,
  locale: "ar" | "en"
) {
  const rows = buildFlatRows(accounts, canViewSales, locale);
  const blob = new Blob([JSON.stringify(rows, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `${sanitizeFilename(workspaceName)}_${stamp}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportAccountsToExcel(
  accounts: Account[],
  workspaceName: string,
  canViewSales: boolean,
  locale: "ar" | "en"
) {
  const rows = buildFlatRows(accounts, canViewSales, locale);
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Accounts");
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${sanitizeFilename(workspaceName)}_${stamp}.xlsx`);
}
