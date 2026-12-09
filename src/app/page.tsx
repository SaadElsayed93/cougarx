"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  Lock,
  Users,
  Loader2,
  FolderKanban,
  KeyRound,
  Tags,
  Activity,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { AppShell, type WorkspaceTab } from "@/components/layout/app-shell";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { CreateGroupModal } from "@/components/workspaces/create-group-modal";
import { MembersPanel } from "@/components/workspaces/members-panel";
import { GroupSettingsPanel } from "@/components/workspaces/group-settings-panel";
import type { Group, GroupRole, Profile } from "@/types/database";

type WorkspaceItem = Group & { role: GroupRole };

function WorkspaceDashboard() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const groupParam = searchParams.get("group");

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("accounts");
  const [createGroupOpen, setCreateGroupOpen] = useState(false);

  const loadUserAndWorkspaces = useCallback(
    async (preferredGroupId?: string | null) => {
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
          avatar_url:
            (user.user_metadata?.avatar_url as string | undefined) ?? null,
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
      setActiveWorkspaceId((prev) => {
        const target = preferredGroupId ?? groupParam ?? prev;
        if (target && list.some((w) => w.id === target)) return target;
        return list[0]?.id ?? null;
      });
      setLoading(false);
    },
    [router, groupParam]
  );

  useEffect(() => {
    loadUserAndWorkspaces();
  }, [loadUserAndWorkspaces]);

  const handleSelectWorkspace = (groupId: string) => {
    setActiveWorkspaceId(groupId);
    const nextWs = workspaces.find((w) => w.id === groupId);
    if (
      nextWs?.is_personal &&
      (activeTab === "members" || activeTab === "settings")
    ) {
      setActiveTab("accounts");
    }
    if (nextWs?.role !== "admin" && activeTab === "activity") {
      setActiveTab("accounts");
    }
  };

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
  const isAdmin = activeWorkspace?.role === "admin";

  return (
    <AppShell
      profile={profile}
      workspaces={workspaces}
      activeWorkspaceId={activeWorkspaceId}
      activeTab={activeTab}
      onSelectWorkspace={handleSelectWorkspace}
      onSelectTab={setActiveTab}
      onCreateGroup={() => setCreateGroupOpen(true)}
      onSignOut={handleSignOut}
    >
      {activeWorkspace && activeTab === "members" && !activeWorkspace.is_personal && profile && (
        <MembersPanel
          key={activeWorkspace.id}
          group={activeWorkspace}
          currentUserId={profile.id}
          isAdmin={isAdmin}
          onGroupUpdated={() => loadUserAndWorkspaces(activeWorkspace.id)}
        />
      )}

      {activeWorkspace && activeTab === "settings" && !activeWorkspace.is_personal && profile && (
        <GroupSettingsPanel
          key={activeWorkspace.id}
          group={activeWorkspace}
          currentUserId={profile.id}
          isAdmin={isAdmin}
          onUpdated={() => loadUserAndWorkspaces(activeWorkspace.id)}
          onLeftOrDeleted={() => {
            setActiveTab("accounts");
            loadUserAndWorkspaces(null);
          }}
        />
      )}

      {activeTab === "accounts" && (
        <Card>
          <CardHeader className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-indigo-500/15 text-indigo-500 flex items-center justify-center">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold">
                  {activeWorkspace?.is_personal
                    ? t.nav.personalVault
                    : activeWorkspace?.name}
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {activeWorkspace?.description ||
                    (locale === "ar"
                      ? "المساحة جاهزة — سنبني الكاتجوري في Stage 5 والأكونتات في Stage 6."
                      : "Workspace ready — Categories come in Stage 5 and Accounts Vault in Stage 6.")}
                </p>
              </div>
            </div>
            <Badge variant="emerald">
              <ShieldCheck className="h-3.5 w-3.5" />
              {locale === "ar" ? "متصل" : "Connected"}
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
      )}

      {activeTab === "categories" && (
        <EmptyState
          icon={<FolderKanban className="h-7 w-7" />}
          title={t.categories.title}
          description={
            locale === "ar"
              ? "مُنشئ الكاتجوري والحقول المخصصة واستيراد الكاتجوري هنبنيه في المرحلة الجاية (Stage 5)!"
              : "Custom Categories, Fields Builder & Group Import are coming next in Stage 5!"
          }
        />
      )}

      {activeTab === "statuses" && (
        <EmptyState
          icon={<Tags className="h-7 w-7" />}
          title={t.statuses.title}
          description={
            locale === "ar"
              ? "إدارة حالات الأكونت والألوان هنبنيها في المرحلة الجاية (Stage 5)!"
              : "Custom Account Statuses & Colors manager is coming next in Stage 5!"
          }
        />
      )}

      {activeTab === "activity" && (
        <EmptyState
          icon={<Activity className="h-7 w-7" />}
          title={t.activity.title}
          description={
            locale === "ar"
              ? "سجل النشاط للأدمن والمزامنة اللحظية هنبنيهم في Stage 7!"
              : "Admin Activity Log & Live Sync are coming in Stage 7!"
          }
        />
      )}

      {activeTab === "trash" && (
        <EmptyState
          icon={<Trash2 className="h-7 w-7" />}
          title={t.nav.trash}
          description={
            locale === "ar"
              ? "سلة المحذوفات والاسترجاع هنبنيهم في Stage 7!"
              : "Recycle Bin & Restore are coming in Stage 7!"
          }
        />
      )}

      {profile && (
        <CreateGroupModal
          open={createGroupOpen}
          onClose={() => setCreateGroupOpen(false)}
          userId={profile.id}
          onCreated={(created) => {
            setActiveTab("accounts");
            loadUserAndWorkspaces(created.id);
          }}
        />
      )}
    </AppShell>
  );
}

export default function HomePage() {
  return (
    <Suspense>
      <WorkspaceDashboard />
    </Suspense>
  );
}
