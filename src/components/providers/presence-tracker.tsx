"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const VISITOR_STORAGE_KEY = "cougarx_visitor_id";

function getOrCreateVisitorId(): string {
  try {
    let id = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (!id) {
      id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(VISITOR_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return `v_${Date.now()}`;
  }
}

export function PresenceTracker() {
  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    const visitorId = getOrCreateVisitorId();
    const supabase = createClient();

    // 1) Record anonymous visit (server-side throttled to once per 30m)
    void supabase
      .rpc("record_site_visit", {
        p_visitor_id: visitorId,
        p_path: window.location.pathname,
      })
      .then(() => {});

    // 2) Join global Realtime Presence channel for live online count
    const channel = supabase.channel("cougarx:online", {
      config: { presence: { key: visitorId } },
    });

    channel.subscribe((status: string) => {
      if (status === "SUBSCRIBED") {
        void channel.track({ online_at: new Date().toISOString() });
      }
    });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  return null;
}
