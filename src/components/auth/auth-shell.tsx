"use client";

import React from "react";
import { Shield, Lock, Users, Zap, BadgeCheck } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { ThemeLangControls } from "@/components/layout/theme-lang-controls";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  const { t, locale } = useLanguage();

  const highlights = [
    {
      icon: <Lock className="h-4 w-4 text-indigo-400" />,
      title:
        locale === "ar"
          ? "خزنة شخصية معزولة 100%"
          : "100% Private Personal Vault",
      desc:
        locale === "ar"
          ? "احفظ أكونتاتك الخاصة بأمان تام ومحدش غيرك يقدر يشوفها."
          : "Store your personal accounts safely — strictly visible only to you.",
    },
    {
      icon: <Users className="h-4 w-4 text-violet-400" />,
      title:
        locale === "ar"
          ? "جروبات شغل بصلاحيات دقيقة"
          : "Role-Based Team Groups",
      desc:
        locale === "ar"
          ? "شارك أكونتات البيع مع فريقك، وتحكم في صلاحيات الأدمن والأسعار والحالات."
          : "Collaborate with your team with granular admin, status, and sales permissions.",
    },
    {
      icon: <Zap className="h-4 w-4 text-emerald-400" />,
      title:
        locale === "ar"
          ? "مزامنة لحظية ونسخ تسليم بضغطة"
          : "Real-Time Sync & One-Click Delivery",
      desc:
        locale === "ar"
          ? "أي تعديل يظهر فوراً عند الفريق، مع نسخ بيانات التسليم للعميل بدون تسريب أرباحك."
          : "Instant live updates across devices plus smart customer delivery copy.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground relative overflow-hidden">
      {/* Ambient Background Glow & Subtle Grid */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 start-1/4 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl dark:bg-indigo-500/15" />
        <div className="absolute -bottom-40 end-1/4 h-96 w-96 rounded-full bg-violet-500/15 blur-3xl dark:bg-violet-500/12" />
        <div
          className="absolute inset-0 opacity-[0.035] dark:opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
      </div>

      {/* Top Header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/30">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight block leading-none">
              {t.brand.name}
            </span>
            <span className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              {t.brand.tagline}
            </span>
          </div>
        </div>
        <ThemeLangControls />
      </header>

      {/* Main Split Content */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left/Start Brand Showcase (Desktop) */}
          <div className="hidden lg:flex lg:col-span-6 flex-col space-y-6 pe-4">
            <div className="inline-flex items-center gap-2 self-start rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-bold text-indigo-600 dark:text-indigo-400">
              <BadgeCheck className="h-4 w-4" />
              {locale === "ar"
                ? "منصة آمنة لإدارة الأكونتات والفرق"
                : "Secure Account Vault & Team Hub"}
            </div>

            <div className="space-y-3">
              <h2 className="text-4xl font-extrabold tracking-tight leading-tight text-zinc-900 dark:text-white">
                {locale === "ar" ? (
                  <>
                    كل أكونتاتك وشغل فريقك في{" "}
                    <span className="bg-gradient-to-r from-indigo-500 to-violet-500 bg-clip-text text-transparent">
                      خزنة واحدة ذكية
                    </span>
                  </>
                ) : (
                  <>
                    All your accounts &amp; team sales in{" "}
                    <span className="bg-gradient-to-r from-indigo-500 to-violet-500 bg-clip-text text-transparent">
                      one smart vault
                    </span>
                  </>
                )}
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-lg">
                {locale === "ar"
                  ? "صمّم الكاتجوري بحقولك الخاصة، تابع الحالات والأرباح، وارفع سكرينات الإثبات مع مزامنة لحظية وأمان كامل."
                  : "Build custom categories with your own fields, track statuses and profits, and attach private screenshots with instant sync."}
              </p>
            </div>

            <div className="space-y-3 pt-2">
              {highlights.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3.5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white/60 dark:bg-zinc-900/50 backdrop-blur-sm p-4"
                >
                  <div className="h-9 w-9 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {item.title}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right/End Auth Card */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto">
            <div className="rounded-3xl border border-zinc-200/90 dark:border-zinc-800/90 bg-white/90 dark:bg-zinc-900/85 backdrop-blur-xl p-6 sm:p-8 shadow-2xl shadow-indigo-500/5 space-y-6">
              <div className="space-y-1.5 text-center">
                <div className="lg:hidden h-11 w-11 mx-auto mb-3 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-lg shadow-indigo-500/25">
                  <Shield className="h-6 w-6" />
                </div>
                <h1 className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
                  {title}
                </h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  {subtitle}
                </p>
              </div>
              {children}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
