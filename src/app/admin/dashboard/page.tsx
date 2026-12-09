"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  BadgeCheck,
  Crown,
  Eye,
  FolderKanban,
  Image as ImageIcon,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  Users,
  Building2,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useLanguage } from "@/components/providers/language-provider";
import { ThemeLangControls } from "@/components/layout/theme-lang-controls";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Profile } from "@/types/database";

interface DailyPoint {
  day: string;
  visits: number;
  signups: number;
}

interface OwnerStats {
  total_users: number;
  users_today: number;
  users_7d: number;
  verified_users: number;
  total_work_groups: number;
  total_accounts: number;
  total_categories: number;
  total_images: number;
  total_visits: number;
  visits_today: number;
  unique_visitors_today: number;
  tier_breakdown: Record<string, number>;
  daily_series: DailyPoint[];
}

export default function OwnerDashboardPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();

  const [me, setMe] = useState<Profile | null>(null);
  const [stats, setStats] = useState<OwnerStats | null>(null);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadStats = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase.rpc("get_owner_dashboard_stats");
    if (error) {
      toast.error(error.message);
      return;
    }
    setStats(data as OwnerStats);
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
      if (myProfile?.is_owner) {
        await loadStats();
      }
      setLoading(false);
    };
    init();
  }, [router, loadStats]);

  // Subscribe to Realtime Presence to see live online users count
  useEffect(() => {
    if (!me?.is_owner) return;
    const supabase = createClient();
    const channel = supabase.channel("cougarx:online");

    const syncOnline = () => {
      const state = channel.presenceState();
      const count = Object.keys(state).length;
      setOnlineCount(Math.max(1, count));
    };

    channel
      .on("presence", { event: "sync" }, syncOnline)
      .on("presence", { event: "join" }, syncOnline)
      .on("presence", { event: "leave" }, syncOnline)
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [me?.is_owner]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadStats();
    setRefreshing(false);
  };

  const maxChartVal = Math.max(
    1,
    ...(stats?.daily_series ?? []).map((d) => Math.max(d.visits, d.signups))
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="h-16 border-b border-zinc-200 dark:border-zinc-800 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-600 dark:text-zinc-300 hover:text-indigo-500 transition-colors shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.common.back}
            </Link>
            <span className="text-zinc-300 dark:text-zinc-700">|</span>
            <div className="flex items-center gap-2 min-w-0">
              <Crown className="h-4 w-4 text-amber-500 shrink-0" />
              <span className="font-bold text-sm truncate">
                {locale === "ar"
                  ? "لوحة إحصائيات صاحب السيرفر"
                  : "Server Owner Dashboard"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {me?.is_owner && (
              <>
                <Link href="/admin/verification">
                  <Button size="sm" variant="outline">
                    <BadgeCheck className="h-4 w-4 text-sky-500" />
                    <span className="hidden sm:inline">
                      {locale === "ar" ? "إدارة التوثيق" : "Verification"}
                    </span>
                  </Button>
                </Link>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  title="Refresh"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                  />
                </Button>
              </>
            )}
            <ThemeLangControls />
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        {loading ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-zinc-500">
              {t.common.loading}
            </CardContent>
          </Card>
        ) : !me?.is_owner ? (
          <Card>
            <CardContent className="py-14 flex flex-col items-center text-center gap-3">
              <div className="h-14 w-14 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
                <ShieldAlert className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-bold">
                {locale === "ar" ? "غير مصرّح بالدخول" : "Owner Access Only"}
              </h2>
              <p className="text-sm text-zinc-500 max-w-md">
                {locale === "ar"
                  ? "هذه اللوحة متاحة فقط لصاحب السيرفر."
                  : "This analytics dashboard is restricted exclusively to the server owner."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Privacy Guarantee Banner */}
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/8 px-5 py-3.5 flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center shrink-0">
                <Lock className="h-4 w-4" />
              </div>
              <div className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {locale === "ar"
                    ? "وضع الخصوصية الكاملة مفعّل:"
                    : "Privacy-First Mode Active:"}
                </span>{" "}
                {locale === "ar"
                  ? "هذه اللوحة تعرض أرقاماً وإحصائيات مجمّعة فقط — بيانات وأكونتات وكلمات مرور المستخدمين محمية ومخفية 100% حتى عن صاحب السيرفر."
                  : "This dashboard displays strictly aggregate counts — user accounts, passwords, and private group data remain 100% hidden even from the server owner."}
              </div>
            </div>

            {/* Top Live & Core KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Live Online Now */}
              <Card className="border-emerald-500/30">
                <CardContent className="p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-500 flex items-center gap-1.5">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                      </span>
                      {locale === "ar" ? "متواجدين لايف الآن" : "Live Online Now"}
                    </span>
                    <Activity className="h-4 w-4 text-emerald-500" />
                  </div>
                  <div className="text-3xl font-extrabold text-emerald-600 dark:text-emerald-400">
                    {onlineCount}
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {locale === "ar"
                      ? "تحديث لحظي عبر Realtime Presence"
                      : "Real-time via Supabase Presence"}
                  </p>
                </CardContent>
              </Card>

              {/* Total Registered Users */}
              <Card>
                <CardContent className="p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-500">
                      {locale === "ar" ? "إجمالي المستخدمين" : "Registered Users"}
                    </span>
                    <Users className="h-4 w-4 text-indigo-500" />
                  </div>
                  <div className="text-3xl font-extrabold">
                    {stats?.total_users ?? 0}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                    <Badge variant="indigo">
                      +{stats?.users_today ?? 0}{" "}
                      {locale === "ar" ? "اليوم" : "today"}
                    </Badge>
                    <span>
                      +{stats?.users_7d ?? 0}{" "}
                      {locale === "ar" ? "آخر 7 أيام" : "7d"}
                    </span>
                  </div>
                </CardContent>
              </Card>

              {/* Site Visits */}
              <Card>
                <CardContent className="p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-500">
                      {locale === "ar" ? "زيارات الموقع" : "Site Visits"}
                    </span>
                    <Eye className="h-4 w-4 text-sky-500" />
                  </div>
                  <div className="text-3xl font-extrabold">
                    {stats?.total_visits ?? 0}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                    <Badge variant="default">
                      {stats?.visits_today ?? 0}{" "}
                      {locale === "ar" ? "اليوم" : "today"}
                    </Badge>
                    <span>
                      {stats?.unique_visitors_today ?? 0}{" "}
                      {locale === "ar" ? "زائر فريد" : "unique"}
                    </span>
                  </div>
                </CardContent>
              </Card>

              {/* Total Stored Accounts (Count Only) */}
              <Card>
                <CardContent className="p-5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-500">
                      {locale === "ar"
                        ? "الأكونتات المحفوظة"
                        : "Stored Vault Accounts"}
                    </span>
                    <KeyRound className="h-4 w-4 text-violet-500" />
                  </div>
                  <div className="text-3xl font-extrabold">
                    {stats?.total_accounts ?? 0}
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {locale === "ar"
                      ? "العدد فقط — البيانات مخفية تماماً"
                      : "Count only — contents stay private"}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Secondary Platform Metrics */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-500">
                      {locale === "ar" ? "جروبات الشغل" : "Work Groups"}
                    </p>
                    <p className="text-xl font-extrabold">
                      {stats?.total_work_groups ?? 0}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center shrink-0">
                    <FolderKanban className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-500">
                      {locale === "ar" ? "الكاتجوري" : "Categories"}
                    </p>
                    <p className="text-xl font-extrabold">
                      {stats?.total_categories ?? 0}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
                    <ImageIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-500">
                      {locale === "ar" ? "الصور المرفوعة" : "Screenshots"}
                    </p>
                    <p className="text-xl font-extrabold">
                      {stats?.total_images ?? 0}
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-sky-500/10 text-sky-500 flex items-center justify-center shrink-0">
                    <BadgeCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-500">
                      {locale === "ar" ? "الحسابات الموثّقة" : "Verified Users"}
                    </p>
                    <p className="text-xl font-extrabold">
                      {stats?.verified_users ?? 0}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* 7-Day Visits & Signups Chart + Verification Breakdown */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-2">
                <CardHeader className="flex items-center justify-between">
                  <h2 className="text-sm font-bold">
                    {locale === "ar"
                      ? "الزيارات والتسجيلات (آخر 7 أيام)"
                      : "Visits & New Signups (Last 7 Days)"}
                  </h2>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1.5 text-zinc-500">
                      <span className="h-2.5 w-2.5 rounded-xs bg-indigo-500" />
                      {locale === "ar" ? "زيارات" : "Visits"}
                    </span>
                    <span className="flex items-center gap-1.5 text-zinc-500">
                      <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                      {locale === "ar" ? "تسجيلات" : "Signups"}
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-44 pt-4">
                    {(stats?.daily_series ?? []).map((point) => {
                      const visitH = Math.max(
                        6,
                        Math.round((point.visits / maxChartVal) * 100)
                      );
                      const signupH = Math.max(
                        point.signups > 0 ? 10 : 4,
                        Math.round((point.signups / maxChartVal) * 100)
                      );
                      return (
                        <div
                          key={point.day}
                          className="flex flex-col items-center gap-2 h-full justify-end"
                        >
                          <div className="flex items-end gap-1 h-32 w-full justify-center">
                            <div
                              title={`Visits: ${point.visits}`}
                              style={{ height: `${visitH}%` }}
                              className="w-3 sm:w-4 rounded-t-md bg-indigo-500/85 transition-all"
                            />
                            <div
                              title={`Signups: ${point.signups}`}
                              style={{ height: `${signupH}%` }}
                              className="w-3 sm:w-4 rounded-t-md bg-emerald-500/85 transition-all"
                            />
                          </div>
                          <span className="text-[10px] text-zinc-500 font-mono">
                            {point.day.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <h2 className="text-sm font-bold">
                    {locale === "ar"
                      ? "توزيع أنواع التوثيق"
                      : "Verification Tiers"}
                  </h2>
                </CardHeader>
                <CardContent className="space-y-3">
                  {Object.keys(stats?.tier_breakdown ?? {}).length === 0 ? (
                    <p className="text-xs text-zinc-500 py-6 text-center">
                      {t.common.noData}
                    </p>
                  ) : (
                    Object.entries(stats?.tier_breakdown ?? {}).map(
                      ([tier, count]) => (
                        <div
                          key={tier}
                          className="flex items-center justify-between text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 px-3.5 py-2.5"
                        >
                          <span className="font-semibold capitalize">
                            {tier}
                          </span>
                          <Badge variant="indigo">{count}</Badge>
                        </div>
                      )
                    )
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
