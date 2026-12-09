"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Shield,
  Lock,
  Users,
  Plus,
  KeyRound,
  FolderKanban,
  Tags,
  Activity,
  Trash2,
  Settings,
  Menu,
  X,
  LogOut,
  UserCircle2,
  Crown,
  BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";
import { ThemeLangControls } from "./theme-lang-controls";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import type { Group, GroupRole, Profile } from "@/types/database";

export type WorkspaceTab =
  | "accounts"
  | "categories"
  | "statuses"
  | "members"
  | "activity"
  | "trash"
  | "settings";

interface AppShellProps {
  profile: Profile | null;
  workspaces: (Group & { role: GroupRole; can_view_sales?: boolean })[];
  activeWorkspaceId: string | null;
  activeTab: WorkspaceTab;
  onSelectWorkspace?: (groupId: string) => void;
  onSelectTab?: (tab: WorkspaceTab) => void;
  onCreateGroup?: () => void;
  onSignOut?: () => void;
  children: React.ReactNode;
}

export function AppShell({
  profile,
  workspaces,
  activeWorkspaceId,
  activeTab,
  onSelectWorkspace,
  onSelectTab,
  onCreateGroup,
  onSignOut,
  children,
}: AppShellProps) {
  const { t, dir } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);

  const personalVault = workspaces.find((w) => w.is_personal);
  const workGroups = workspaces.filter((w) => !w.is_personal);
  const activeWorkspace =
    workspaces.find((w) => w.id === activeWorkspaceId) ??
    personalVault ??
    workspaces[0] ??
    null;

  const isAdmin = activeWorkspace?.role === "admin";
  const isPersonal = activeWorkspace?.is_personal ?? true;
  const canViewSales = Boolean(
    isPersonal || isAdmin || activeWorkspace?.can_view_sales
  );

  const navItems: {
    id: WorkspaceTab;
    label: string;
    icon: React.ReactNode;
    visible: boolean;
  }[] = [
    {
      id: "accounts",
      label: t.nav.accounts,
      icon: <KeyRound className="h-4 w-4" />,
      visible: true,
    },
    {
      id: "categories",
      label: t.nav.categories,
      icon: <FolderKanban className="h-4 w-4" />,
      visible: true,
    },
    {
      id: "statuses",
      label: t.nav.statuses,
      icon: <Tags className="h-4 w-4" />,
      visible: canViewSales,
    },
    {
      id: "members",
      label: t.nav.members,
      icon: <Users className="h-4 w-4" />,
      visible: !isPersonal,
    },
    {
      id: "activity",
      label: t.nav.activityLog,
      icon: <Activity className="h-4 w-4" />,
      visible: isAdmin,
    },
    {
      id: "trash",
      label: t.nav.trash,
      icon: <Trash2 className="h-4 w-4" />,
      visible: true,
    },
    {
      id: "settings",
      label: t.nav.settings,
      icon: <Settings className="h-4 w-4" />,
      visible: !isPersonal,
    },
  ];

  const handleWorkspaceClick = (id: string) => {
    onSelectWorkspace?.(id);
    setMobileOpen(false);
  };

  const handleTabClick = (tab: WorkspaceTab) => {
    onSelectTab?.(tab);
    setMobileOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-zinc-950 border-e border-zinc-200 dark:border-zinc-800/90">
      {/* Brand */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800/80 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/25">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight leading-none text-zinc-900 dark:text-white">
              {t.brand.name}
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
              {t.brand.tagline}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Workspaces Switcher */}
      <div className="p-3 space-y-4 overflow-y-auto flex-1">
        {/* Personal Vault */}
        {personalVault && (
          <div>
            <button
              type="button"
              onClick={() => handleWorkspaceClick(personalVault.id)}
              className={cn(
                "w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer",
                activeWorkspace?.id === personalVault.id
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                  : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
              )}
            >
              <Lock className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.nav.personalVault}</span>
            </button>
          </div>
        )}

        {/* Work Groups */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              {t.nav.groups}
            </span>
            {onCreateGroup && (
              <button
                type="button"
                onClick={() => {
                  onCreateGroup();
                  setMobileOpen(false);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {t.nav.newGroup}
              </button>
            )}
          </div>

          <div className="space-y-1">
            {workGroups.length === 0 ? (
              <p className="px-3 py-2 text-xs text-zinc-400 dark:text-zinc-500">
                {t.common.noData}
              </p>
            ) : (
              workGroups.map((group) => {
                const selected = activeWorkspace?.id === group.id;
                return (
                  <button
                    key={group.id}
                    type="button"
                    onClick={() => handleWorkspaceClick(group.id)}
                    className={cn(
                      "w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer",
                      selected
                        ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                        : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900"
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {group.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={group.avatar_url}
                          alt={group.name}
                          className="h-5 w-5 rounded-md object-cover shrink-0"
                        />
                      ) : (
                        <Users className="h-4 w-4 shrink-0 opacity-80" />
                      )}
                      <span className="truncate">{group.name}</span>
                    </span>
                    {group.role === "admin" && (
                      <span
                        className={cn(
                          "text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0",
                          selected
                            ? "bg-white/20 text-white"
                            : "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                        )}
                      >
                        {t.nav.adminBadge}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Workspace Section Navigation */}
        {activeWorkspace && (
          <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800/80 space-y-1">
            {navItems
              .filter((item) => item.visible)
              .map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabClick(item.id)}
                    className={cn(
                      "w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer",
                      isActive
                        ? "bg-zinc-100 dark:bg-zinc-800/90 text-indigo-600 dark:text-indigo-400 font-semibold"
                        : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/70 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100"
                    )}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
          </div>
        )}
      </div>

      {/* Footer User Profile */}
      <div className="p-3 border-t border-zinc-200 dark:border-zinc-800/80 shrink-0 space-y-2">
        {profile?.is_owner && (
          <Link
            href="/admin/dashboard"
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/25 hover:bg-indigo-500/20 transition-colors"
          >
            <BarChart3 className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {dir === "rtl" ? "لوحة صاحب السيرفر" : "Owner Dashboard"}
            </span>
          </Link>
        )}
        {(profile?.is_owner || profile?.can_manage_verification) && (
          <Link
            href="/admin/verification"
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25 hover:bg-amber-500/20 transition-colors"
          >
            <Crown className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {dir === "rtl" ? "إدارة التوثيق" : "Verification Panel"}
            </span>
          </Link>
        )}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-zinc-50 dark:bg-zinc-900/80 p-2.5 border border-zinc-200/70 dark:border-zinc-800">
          <Link
            href="/profile"
            className="flex items-center gap-2.5 min-w-0 hover:opacity-85 transition-opacity"
          >
            {profile?.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatar_url}
                alt={profile.full_name ?? "User"}
                className="h-8 w-8 rounded-full object-cover shrink-0 border border-zinc-200 dark:border-zinc-700"
              />
            ) : (
              <div className="h-8 w-8 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <UserCircle2 className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                  {profile?.full_name || "CougarX User"}
                </p>
                <VerifiedBadge profile={profile} size="sm" />
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {profile?.email || "—"}
              </p>
            </div>
          </Link>
          {onSignOut && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onSignOut}
              title={t.nav.logout}
              className="shrink-0 text-zinc-500 hover:text-rose-500"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-68 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            className={cn(
              "relative z-10 w-72 max-w-[85vw] h-full shadow-2xl",
              dir === "rtl" ? "ms-0" : "me-0"
            )}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 sticky top-0 z-30 flex items-center justify-between gap-4 px-4 sm:px-6 border-b border-zinc-200/90 dark:border-zinc-800/90 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="flex items-center gap-2 min-w-0">
              <h1 className="text-base sm:text-lg font-bold truncate text-zinc-900 dark:text-zinc-100">
                {activeWorkspace
                  ? activeWorkspace.is_personal
                    ? t.nav.personalVault
                    : activeWorkspace.name
                  : t.brand.name}
              </h1>
              {activeWorkspace && !activeWorkspace.is_personal && (
                <Badge variant={isAdmin ? "indigo" : "default"}>
                  {isAdmin ? t.nav.adminBadge : t.nav.memberBadge}
                </Badge>
              )}
            </div>
          </div>

          <ThemeLangControls />
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
