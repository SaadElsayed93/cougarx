"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Lock, Users, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { AppShell, type WorkspaceTab } from "@/components/layout/app-shell";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Group, GroupRole, Profile } from "@/types/database";

type WorkspaceItem = Group & { role: GroupRole };

export default function HomePage() {
  const { t, locale } = useLanguage();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("accounts");

  const loadUserAndWorkspaces = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push("/login");
      return;
    }

    const { error: setupError } = await supabase.rpc("ensure_user_setup");
    if (setupError) {
      console.error("ensure_user_setup error:", setupError);
    }

    const [
      { data: profileData, error: profileError },
      { data: memberships, error: membershipsError },
    ] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase
        .from("group_members")
        .select("role, groups(*)")
        .eq("user_id", user.id),
    ]);

    if (profileError) {
      console.error("profile load error:", profileError);
      toast.error(profileError.message);
    }
    if (membershipsError) {
      console.error("memberships load error:", membershipsError);
    }

    if (profileData) {
      setProfile(profileData as Profile);
    } else {
      setProfile({
        id: user.id,
        email: user.email ?? "",
        full_name:
          (user.user_metadata?.full_name as string | undefined) ||
          (user.user_metadata?.name as string | undefined) ||
          user.email?.split("@")[0] ||
          "CougarX User",
        avatar_url: (user.user_metadata?.avatar_url as string | undefined) ?? null,
        created_at: user.created_at,
        updated_at: user.created_at,
      });
    }

    const rawMemberships = (memberships ?? []) as Array<{
      role: string;
      groups: Group | null;
    }>;

    const list: WorkspaceItem[] = rawMemberships
      .map((m) => {
        if (!m.groups) return null;
        return { ...m.groups, role: m.role as GroupRole };
      })
      .filter((x): x is WorkspaceItem => x !== null)
      .sort((a, b) => {
        if (a.is_personal !== b.is_personal) return a.is_personal ? -1 : 1;
        return a.created_at.localeCompare(b.created_at);
      });

    setWorkspaces(list);
    setActiveWorkspaceId((prev) =>
      prev && list.some((w) => w.id === prev) ? prev : list[0]?.id ?? null
    );
    setLoading(false);
  }, [router]);

  useEffect(() => {
    loadUserAndWorkspaces();
  }, [loadUserAndWorkspaces]);

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
          <p className="text-sm text-zinc-500">{t.common.loading}</p>
        </div>
      </div>
    );
  }

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId);

  return (
    <AppShell
      profile={profile}
      workspaces={workspaces}
      activeWorkspaceId={activeWorkspaceId}
      activeTab={activeTab}
      onSelectWorkspace={setActiveWorkspaceId}
      onSelectTab={setActiveTab}
      onCreateGroup={() =>
        toast.info(
          locale === "ar"
            ? "إنشاء وإدارة الجروبات هتتفعل في Stage 4!"
            : "Group creation & management will be built in Stage 4!"
        )
      }
      onSignOut={handleSignOut}
    >
      <Card>
        <CardHeader className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {locale === "ar"
                  ? `أهلاً بك يا ${profile?.full_name || "بطل"} في CougarX!`
                  : `Welcome, ${profile?.full_name || "User"}, to CougarX!`}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {locale === "ar"
                  ? "حسابك متوصل بنجاح بقاعدة البيانات ومساحتك الشخصية جاهزة."
                  : "Your account is live on Supabase and your Personal Vault is ready."}
              </p>
            </div>
          </div>
          <Badge variant="emerald">
            {locale === "ar" ? "متصل لايف" : "Live"}
          </Badge>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500">
              <Lock className="h-4 w-4 text-indigo-500" />
              {locale === "ar" ? "المساحة النشطة" : "Active Workspace"}
            </div>
            <div className="text-lg font-bold">
              {activeWorkspace?.is_personal
                ? t.nav.personalVault
                : activeWorkspace?.name ?? "—"}
            </div>
          </div>
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-500">
              <Users className="h-4 w-4 text-violet-500" />
              {locale === "ar" ? "إجمالي المساحات" : "Total Workspaces"}
            </div>
            <div className="text-lg font-bold">{workspaces.length}</div>
          </div>
        </CardContent>
      </Card>
    </AppShell>
  );
}
