"use client";

import React, { useState } from "react";
import { KeyRound, FolderKanban, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { AppShell, type WorkspaceTab } from "@/components/layout/app-shell";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Group, GroupRole, Profile } from "@/types/database";

const demoProfile: Profile = {
  id: "demo-user",
  email: "saad@cougarx.app",
  full_name: "Saad",
  avatar_url: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const demoWorkspaces: (Group & { role: GroupRole })[] = [
  {
    id: "personal-demo",
    name: "Personal Vault",
    description: null,
    avatar_url: null,
    is_personal: true,
    owner_id: "demo-user",
    invite_code: null,
    invite_enabled: false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    role: "admin",
  },
  {
    id: "team-demo",
    name: "Eldorado Team",
    description: "Gaming accounts sales hub",
    avatar_url: null,
    is_personal: false,
    owner_id: "demo-user",
    invite_code: "demo123",
    invite_enabled: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    role: "admin",
  },
];

export default function HomePage() {
  const { t, locale } = useLanguage();
  const [workspaceId, setWorkspaceId] = useState("personal-demo");
  const [tab, setTab] = useState<WorkspaceTab>("accounts");

  return (
    <AppShell
      profile={demoProfile}
      workspaces={demoWorkspaces}
      activeWorkspaceId={workspaceId}
      activeTab={tab}
      onSelectWorkspace={setWorkspaceId}
      onSelectTab={setTab}
      onCreateGroup={() =>
        toast.info(
          locale === "ar"
            ? "إنشاء الجروبات الحقيقي هيشتغل في Stage 4!"
            : "Real group creation will be wired in Stage 4!"
        )
      }
    >
      <div className="space-y-6">
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold">
                  {locale === "ar"
                    ? "مرحباً بك في CougarX — Stage 2 جاهزة!"
                    : "Welcome to CougarX — Stage 2 Ready!"}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {locale === "ar"
                    ? "جرّب التبديل بين العربي والإنجليزي، والـ Dark/Light Mode، والتنقل في القائمة."
                    : "Try switching Arabic/English, Dark/Light mode, and navigating the workspace shell."}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => toast.success(t.common.copied)}
            >
              <Sparkles className="h-4 w-4" />
              {t.common.copy}
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500">
                <KeyRound className="h-4 w-4 text-indigo-500" />
                {t.accounts.statsTotal}
              </div>
              <div className="text-2xl font-extrabold">24</div>
              <Badge hexColor="#3b82f6">
                {locale === "ar" ? "شغالين عليه" : "In Progress"}
              </Badge>
            </div>
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500">
                <FolderKanban className="h-4 w-4 text-purple-500" />
                {t.accounts.statsListed}
              </div>
              <div className="text-2xl font-extrabold">11</div>
              <Badge hexColor="#a855f7">
                {locale === "ar" ? "معروض للبيع" : "Listed"}
              </Badge>
            </div>
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                {t.accounts.statsSold}
              </div>
              <div className="text-2xl font-extrabold">9</div>
              <Badge hexColor="#10b981">
                {locale === "ar" ? "اتباع" : "Sold"}
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}
