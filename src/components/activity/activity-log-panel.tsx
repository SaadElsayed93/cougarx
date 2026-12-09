"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import {
  Activity,
  Loader2,
  Search,
  UserCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useWorkspaceRealtime } from "@/hooks/use-workspace-realtime";
import { formatDateTime } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { VerifiedBadge } from "@/components/ui/verified-badge";
import type { ActivityLog } from "@/types/database";

interface ActivityLogPanelProps {
  groupId: string;
}

function getActionVariant(
  action: string
): "emerald" | "indigo" | "amber" | "rose" | "default" {
  if (action.endsWith("created") || action.endsWith("restored") || action.endsWith("added")) {
    return "emerald";
  }
  if (action.endsWith("trashed")) return "amber";
  if (action.endsWith("deleted") || action.endsWith("removed")) return "rose";
  if (action.endsWith("status_changed") || action.endsWith("updated") || action.endsWith("role_changed")) {
    return "indigo";
  }
  return "default";
}

export function ActivityLogPanel({ groupId }: ActivityLogPanelProps) {
  const { t, locale } = useLanguage();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [entityFilter, setEntityFilter] = useState("all");
  const [search, setSearch] = useState("");

  const loadLogs = useCallback(async () => {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("activity_logs")
      .select("*, actor:profiles(*)")
      .eq("group_id", groupId)
      .order("created_at", { ascending: false })
      .limit(150);

    if (error) {
      toast.error(error.message);
    } else {
      setLogs((data ?? []) as ActivityLog[]);
    }
    setLoading(false);
  }, [groupId]);

  useEffect(() => {
    setLoading(true);
    loadLogs();
  }, [loadLogs]);

  useWorkspaceRealtime(groupId, ["activity_logs"], loadLogs);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((log) => {
      if (entityFilter !== "all" && log.entity_type !== entityFilter) {
        return false;
      }
      if (!q) return true;
      const actorName = (log.actor?.full_name ?? "").toLowerCase();
      const actorEmail = (log.actor?.email ?? "").toLowerCase();
      const title = (log.entity_title ?? "").toLowerCase();
      return (
        actorName.includes(q) ||
        actorEmail.includes(q) ||
        title.includes(q) ||
        log.action.toLowerCase().includes(q)
      );
    });
  }, [logs, entityFilter, search]);

  const getActionLabel = (action: string) => {
    const map = t.activity.actions as Record<string, string>;
    return map[action] ?? action;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Activity className="h-5 w-5 text-indigo-500" />
            {t.activity.title}
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t.activity.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative w-56">
            <Search className="h-4 w-4 text-zinc-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.common.search}
              className="ps-9 h-9 text-xs"
            />
          </div>
          <Select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="w-36 h-9 py-1 text-xs"
          >
            <option value="all">{t.common.all}</option>
            <option value="account">{t.nav.accounts}</option>
            <option value="category">{t.nav.categories}</option>
            <option value="member">{t.nav.members}</option>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-7 w-7" />}
          title={t.activity.title}
          description={t.activity.empty}
        />
      ) : (
        <Card>
          <CardContent className="p-0 divide-y divide-zinc-200 dark:divide-zinc-800">
            {filtered.map((log) => (
              <div
                key={log.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-5 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {log.actor?.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={log.actor.avatar_url}
                      alt={log.actor.full_name ?? "Actor"}
                      className="h-8 w-8 rounded-full object-cover shrink-0 border border-zinc-200 dark:border-zinc-700"
                    />
                  ) : (
                    <div className="h-8 w-8 rounded-full bg-indigo-500/15 text-indigo-500 flex items-center justify-center shrink-0">
                      <UserCircle2 className="h-5 w-5" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap text-sm">
                      <span className="font-bold">
                        {log.actor?.full_name || log.actor?.email || "System"}
                      </span>
                      <VerifiedBadge profile={log.actor} size="sm" />
                      <Badge variant={getActionVariant(log.action)}>
                        {getActionLabel(log.action)}
                      </Badge>
                      {log.entity_title && (
                        <span className="font-semibold text-zinc-700 dark:text-zinc-200 truncate">
                          &ldquo;{log.entity_title}&rdquo;
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <span className="text-[11px] text-zinc-400 shrink-0 font-mono">
                  {formatDateTime(
                    log.created_at,
                    locale === "ar" ? "ar-EG" : "en-US"
                  )}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
