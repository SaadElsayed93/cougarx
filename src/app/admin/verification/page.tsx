"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  Crown,
  Search,
  ShieldAlert,
  UserCheck,
  UserCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useLanguage } from "@/components/providers/language-provider";
import { ThemeLangControls } from "@/components/layout/theme-lang-controls";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import type { Profile } from "@/types/database";

interface ManagedUser {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  is_owner: boolean;
  is_verified: boolean;
  can_manage_verification: boolean;
  verification_tier: "owner" | "verified" | "pro" | null;
  verified_at: string | null;
  created_at: string;
}

export default function VerificationAdminPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();

  const [me, setMe] = useState<Profile | null>(null);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadUsers = useCallback(async (query: string) => {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("list_users_for_verification", {
      p_search: query,
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    setUsers((data ?? []) as ManagedUser[]);
  }, []);

  useEffect(() => {
    const init = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }
      const { data: myProfile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      setMe(myProfile as Profile | null);
      if (myProfile?.is_owner || myProfile?.can_manage_verification) {
        await loadUsers("");
      }
      setLoading(false);
    };
    init();
  }, [router, loadUsers]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await loadUsers(search);
  };

  const toggleVerification = async (
    target: ManagedUser,
    nextVerified: boolean,
    tier: "verified" | "pro" = "verified"
  ) => {
    setBusyId(target.id);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("set_user_verification", {
        p_target_user_id: target.id,
        p_verified: nextVerified,
        p_tier: tier,
      });
      if (error) throw error;
      toast.success(
        nextVerified
          ? locale === "ar"
            ? "تم توثيق الحساب بنجاح!"
            : "Account verified!"
          : locale === "ar"
            ? "تم إلغاء التوثيق"
            : "Verification removed"
      );
      await loadUsers(search);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  };

  const toggleVerifierPermission = async (
    target: ManagedUser,
    nextCanManage: boolean
  ) => {
    setBusyId(target.id);
    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("set_verifier_permission", {
        p_target_user_id: target.id,
        p_can_manage: nextCanManage,
      });
      if (error) throw error;
      toast.success(
        nextCanManage
          ? locale === "ar"
            ? "تم منح صلاحية التوثيق للعضو"
            : "Verifier permission granted"
          : locale === "ar"
            ? "تم سحب صلاحية التوثيق"
            : "Verifier permission revoked"
      );
      await loadUsers(search);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  };

  const authorized = Boolean(me?.is_owner || me?.can_manage_verification);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="h-16 border-b border-zinc-200 dark:border-zinc-800 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-5xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-600 dark:text-zinc-300 hover:text-indigo-500 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.common.back}
            </Link>
            <span className="text-zinc-300 dark:text-zinc-700">|</span>
            <div className="flex items-center gap-2">
              <Crown className="h-4 w-4 text-amber-500" />
              <span className="font-bold text-sm">
                {locale === "ar"
                  ? "إدارة التوثيق وصاحب السيرفر"
                  : "Owner & Verification Panel"}
              </span>
            </div>
          </div>
          <ThemeLangControls />
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
        {loading ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-zinc-500">
              {t.common.loading}
            </CardContent>
          </Card>
        ) : !authorized ? (
          <Card>
            <CardContent className="py-14 flex flex-col items-center text-center gap-3">
              <div className="h-14 w-14 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
                <ShieldAlert className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-bold">
                {locale === "ar" ? "غير مصرّح بالدخول" : "Access Denied"}
              </h2>
              <p className="text-sm text-zinc-500 max-w-md">
                {locale === "ar"
                  ? "هذه اللوحة متاحة فقط لصاحب السيرفر أو الأشخاص المصرّح لهم بإدارة التوثيق."
                  : "This panel is only accessible to the server owner or authorized verifiers."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-lg font-extrabold flex items-center gap-2">
                  <BadgeCheck className="h-5 w-5 text-sky-500" />
                  {locale === "ar"
                    ? "إدارة علامات التوثيق والصلاحيات"
                    : "Manage Verification Badges & Permissions"}
                </h1>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  {me?.is_owner
                    ? locale === "ar"
                      ? "بصفتك صاحب السيرفر يمكنك توثيق أي حساب ومنح صلاحية التوثيق لأشخاص محددين."
                      : "As Server Owner, you can verify any user and delegate verifier permissions."
                    : locale === "ar"
                      ? "لديك صلاحية منح وإلغاء علامة التوثيق للمستخدمين."
                      : "You have permission to grant or revoke user verification badges."}
                </p>
              </div>

              <form onSubmit={handleSearch} className="flex gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="h-4 w-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      locale === "ar"
                        ? "ابحث بالاسم أو الإيميل..."
                        : "Search by name or email..."
                    }
                    className="ps-9"
                  />
                </div>
                <Button type="submit" variant="secondary">
                  {t.common.search}
                </Button>
              </form>
            </CardHeader>

            <CardContent className="divide-y divide-zinc-200 dark:divide-zinc-800 p-0">
              {users.length === 0 ? (
                <div className="py-12 text-center text-sm text-zinc-500">
                  {t.common.noData}
                </div>
              ) : (
                users.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-col md:flex-row md:items-center justify-between gap-4 px-5 py-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {u.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={u.avatar_url}
                          alt={u.full_name ?? u.email}
                          className="h-10 w-10 rounded-full object-cover shrink-0 border border-zinc-200 dark:border-zinc-700"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
                          <UserCircle2 className="h-6 w-6" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-sm truncate">
                            {u.full_name || "CougarX User"}
                          </span>
                          <VerifiedBadge profile={u} showLabel />
                          {!u.is_owner && u.can_manage_verification && (
                            <Badge variant="indigo">
                              {locale === "ar"
                                ? "مصرّح بالتوثيق"
                                : "Can Verify"}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500 truncate" dir="ltr">
                          {u.email}
                        </p>
                      </div>
                    </div>

                    {!u.is_owner && (
                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        {u.is_verified ? (
                          <Button
                            size="sm"
                            variant="outline"
                            loading={busyId === u.id}
                            onClick={() => toggleVerification(u, false)}
                          >
                            {locale === "ar" ? "إلغاء التوثيق" : "Unverify"}
                          </Button>
                        ) : (
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              loading={busyId === u.id}
                              onClick={() =>
                                toggleVerification(u, true, "verified")
                              }
                            >
                              <BadgeCheck className="h-3.5 w-3.5" />
                              {locale === "ar" ? "توثيق" : "Verify"}
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              loading={busyId === u.id}
                              onClick={() => toggleVerification(u, true, "pro")}
                            >
                              PRO
                            </Button>
                          </>
                        )}

                        {me?.is_owner && (
                          <Button
                            size="sm"
                            variant={
                              u.can_manage_verification ? "danger" : "ghost"
                            }
                            loading={busyId === u.id}
                            onClick={() =>
                              toggleVerifierPermission(
                                u,
                                !u.can_manage_verification
                              )
                            }
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            {u.can_manage_verification
                              ? locale === "ar"
                                ? "سحب صلاحية التوثيق"
                                : "Revoke Verifier"
                              : locale === "ar"
                                ? "منح صلاحية التوثيق"
                                : "Allow Verify"}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
