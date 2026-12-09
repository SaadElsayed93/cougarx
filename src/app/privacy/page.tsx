"use client";

import React from "react";
import Link from "next/link";
import { Shield, ArrowLeft } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { ThemeLangControls } from "@/components/layout/theme-lang-controls";
import { Card, CardContent } from "@/components/ui/card";

export default function PrivacyPolicyPage() {
  const { t, locale } = useLanguage();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="h-16 border-b border-zinc-200 dark:border-zinc-800 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-3xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-600 dark:text-zinc-300 hover:text-indigo-500 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.common.back}
            </Link>
            <span className="text-zinc-300 dark:text-zinc-700">|</span>
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-indigo-500" />
              <span className="font-bold text-sm">CougarX</span>
            </div>
          </div>
          <ThemeLangControls />
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 sm:p-6 py-8">
        <Card>
          <CardContent className="p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
            <div>
              <h1 className="text-2xl font-extrabold text-zinc-900 dark:text-white">
                {locale === "ar"
                  ? "سياسة الخصوصية — CougarX"
                  : "Privacy Policy — CougarX"}
              </h1>
              <p className="text-xs text-zinc-500 mt-1">
                {locale === "ar"
                  ? "آخر تحديث: 2026"
                  : "Last updated: 2026"}
              </p>
            </div>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                {locale === "ar"
                  ? "1. البيانات التي نجمعها"
                  : "1. Information We Collect"}
              </h2>
              <p>
                {locale === "ar"
                  ? "عند تسجيل الدخول إلى CougarX باستخدام البريد الإلكتروني أو Google أو Facebook، نجمع فقط اسمك وبريدك الإلكتروني وصورة الملف الشخصي لتعريف حسابك وتمكينك من استخدام خزنتك الشخصية أو الانضمام إلى جروبات فريقك."
                  : "When you sign in to CougarX via Email, Google, or Facebook, we only collect your name, email address, and profile picture to identify your account and provide access to your Personal Vault and team groups."}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                {locale === "ar"
                  ? "2. حماية البيانات والخصوصية"
                  : "2. Data Protection & Isolation"}
              </h2>
              <p>
                {locale === "ar"
                  ? "جميع بياناتك في المساحة الشخصية معزولة ومحمية بسياسات أمان صارمة على مستوى قاعدة البيانات (Row Level Security) ولا يمكن لأي مستخدم آخر — ولا حتى صاحب السيرفر — الاطلاع على أكونتاتك أو كلمات مرورك الخاصة."
                  : "All data stored in your Personal Vault is strictly isolated using PostgreSQL Row Level Security (RLS). No other user — including the server owner — can view your private accounts or credentials."}
              </p>
            </section>

            <section id="data-deletion" className="space-y-2">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                {locale === "ar"
                  ? "3. حذف البيانات (Data Deletion Instructions)"
                  : "3. Data Deletion Instructions"}
              </h2>
              <p>
                {locale === "ar"
                  ? "يمكنك حذف أي أكونت أو جروب قمت بإنشائه في أي وقت من داخل التطبيق. لطلب حذف حسابك وجميع بياناتك المرتبطة بتسجيل الدخول عبر Facebook أو Google بشكل كامل، تواصل معنا عبر البريد الإلكتروني: saadelsayed721@gmail.com وسيتم الحذف نهائياً خلال 48 ساعة."
                  : "You may delete any account or group you created directly inside the app at any time. To request complete deletion of your CougarX account and all associated Facebook/Google login data, please email saadelsayed721@gmail.com and your data will be permanently deleted within 48 hours."}
              </p>
            </section>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
