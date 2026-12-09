"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

type RealtimeTable =
  | "accounts"
  | "account_images"
  | "categories"
  | "statuses"
  | "group_members"
  | "activity_logs";

/**
 * Subscribes to live Supabase Realtime postgres_changes for a specific workspace (group_id).
 * Debounces rapid updates so batch operations trigger a single clean refresh.
 */
export function useWorkspaceRealtime(
  groupId: string | null | undefined,
  tables: RealtimeTable[],
  onSync: () => void
) {
  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  const tablesKey = tables.join(",");

  useEffect(() => {
    if (!groupId || tables.length === 0) return;

    const supabase = createClient();
    const channelName = `cougarx:ws:${groupId}:${tablesKey}:${Math.random().toString(36).slice(2, 7)}`;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const scheduleSync = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        onSyncRef.current();
      }, 180);
    };

    let channel = supabase.channel(channelName);

    for (const table of tables) {
      channel = channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          filter: `group_id=eq.${groupId}`,
        },
        scheduleSync
      );
    }

    channel.subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, tablesKey]);
}
