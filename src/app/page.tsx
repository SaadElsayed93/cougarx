"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { AppShell, type WorkspaceTab } from "@/components/layout/app-shell";
import { useLanguage } from "@/components/providers/language-provider";
import { CreateGroupModal } from "@/components/workspaces/create-group-modal";
import { MembersPanel } from "@/components/workspaces/members-panel";
import { GroupSettingsPanel } from "@/components/workspaces/group-settings-panel";
import { CategoriesPanel } from "@/components/categories/categories-panel";
import { StatusesPanel } from "@/components/statuses/statuses-panel";
import { AccountsPanel } from "@/components/accounts/accounts-panel";
import { ActivityLogPanel } from "@/components/activity/activity-log-panel";
import { TrashPanel } from "@/components/trash/trash-panel";
import type { Group, GroupRole, Profile } from "@/types/database";

type WorkspaceItem = Group & { role: GroupRole; can_view_sales: boolean };

function WorkspaceDashboard() {
  const { t } = useLanguage();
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
          .select("role, can_view_sales, groups(*)")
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
        can_view_sales?: boolean;
        groups: Group | null;
      }>;

      const list: WorkspaceItem[] = rawMemberships
        .map((m) => {
          if (!m.groups) return null;
          return {
            ...m.groups,
            role: m.role as GroupRole,
            can_view_sales: Boolean(m.can_view_sales),
          };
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
  const canViewSales = Boolean(
    activeWorkspace?.is_personal || isAdmin || activeWorkspace?.can_view_sales
  );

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

      {activeWorkspace && activeTab === "accounts" && profile && (
        <AccountsPanel
          key={activeWorkspace.id}
          groupId={activeWorkspace.id}
          workspaceName={
            activeWorkspace.is_personal
              ? "CougarX_Personal_Vault"
              : activeWorkspace.name
          }
          userId={profile.id}
          isAdmin={isAdmin}
          canViewSales={canViewSales}
          onGoToCategories={() => setActiveTab("categories")}
        />
      )}

      {activeWorkspace && activeTab === "categories" && profile && (
        <CategoriesPanel
          key={activeWorkspace.id}
          groupId={activeWorkspace.id}
          userId={profile.id}
          isAdmin={isAdmin}
          allWorkspaces={workspaces}
        />
      )}

      {activeWorkspace && activeTab === "statuses" && canViewSales && (
        <StatusesPanel
          key={activeWorkspace.id}
          groupId={activeWorkspace.id}
          isAdmin={isAdmin}
        />
      )}

      {activeWorkspace && activeTab === "activity" && isAdmin && (
        <ActivityLogPanel
          key={activeWorkspace.id}
          groupId={activeWorkspace.id}
        />
      )}

      {activeWorkspace && activeTab === "trash" && profile && (
        <TrashPanel
          key={activeWorkspace.id}
          groupId={activeWorkspace.id}
          userId={profile.id}
          isAdmin={isAdmin}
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
