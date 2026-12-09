"use client";

import React from "react";
import Link from "next/link";
import { Shield, ArrowLeft } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { ThemeLangControls } from "@/components/layout/theme-lang-controls";
import { Card, CardContent } from "@/components/ui/card";

export default function TermsOfServicePage() {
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
                  ? "شروط الخدمة — CougarX"
                  : "Terms of Service — CougarX"}
              </h1>
              <p className="text-xs text-zinc-500 mt-1">
                {locale === "ar" ? "آخر تحديث: 2026" : "Last updated: 2026"}
              </p>
            </div>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                {locale === "ar"
                  ? "1. قبول الشروط"
                  : "1. Acceptance of Terms"}
              </h2>
              <p>
                {locale === "ar"
                  ? "باستخدامك لمنصة CougarX فإنك توافق على الالتزام بهذه الشروط واستخدام المنصة بشكل قانوني وآمن لإدارة حساباتك الشخصية أو التعاون مع فريقك."
                  : "By accessing or using CougarX, you agree to these Terms of Service and agree to use the platform lawfully to manage your personal vault or collaborate with your team."}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                {locale === "ar"
                  ? "2. مسؤولية الحساب والأمان"
                  : "2. Account Responsibility"}
              </h2>
              <p>
                {locale === "ar"
                  ? "أنت مسؤول عن الحفاظ على سرية بيانات الدخول الخاصة بك وعن إدارة صلاحيات أعضاء الجروبات التي تنشئها. يمكنك حذف بياناتك أو مغادرة أي جروب في أي وقت."
                  : "You are responsible for maintaining the confidentiality of your login credentials and managing permissions for any work groups you administer. You may export or delete your data at any time."}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-zinc-900 dark:text-white">
                {locale === "ar"
                  ? "3. التواصل والدعم"
                  : "3. Contact"}
              </h2>
              <p>
                {locale === "ar"
                  ? "لأي استفسار بخصوص شروط الخدمة يمكنك التواصل معنا عبر البريد الإلكتروني: saadelsayed721@gmail.com"
                  : "For any questions regarding these Terms of Service, please contact us at saadelsayed721@gmail.com."}
              </p>
            </section>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
