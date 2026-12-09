"use client";

import React from "react";
import { Shield } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { ThemeLangControls } from "@/components/layout/theme-lang-controls";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  const { t } = useLanguage();

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground relative overflow-hidden">
      {/* Subtle decorative glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 start-1/2 -translate-x-1/2 h-80 w-[36rem] rounded-full bg-indigo-500/15 blur-3xl dark:bg-indigo-500/12" />
      </div>

      {/* Top bar */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/25">
            <Shield className="h-5 w-5" />
          </div>
          <span className="text-lg font-extrabold tracking-tight">
            {t.brand.name}
          </span>
        </div>
        <ThemeLangControls />
      </header>

      {/* Main Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-900/85 backdrop-blur-md p-6 sm:p-8 shadow-xl space-y-6">
          <div className="space-y-1.5 text-center">
            <h1 className="text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-white">
              {title}
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {subtitle}
            </p>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
