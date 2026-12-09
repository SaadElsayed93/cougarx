"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const VISITOR_STORAGE_KEY = "cougarx_visitor_id";

interface PresenceContextValue {
  onlineCount: number;
}

const PresenceContext = createContext<PresenceContextValue>({ onlineCount: 1 });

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

export function PresenceProvider({ children }: { children: React.ReactNode }) {
  const [onlineCount, setOnlineCount] = useState(1);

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

    // 2) Single global Realtime Presence channel for live online count
    const channel = supabase.channel("cougarx:online", {
      config: { presence: { key: visitorId } },
    });

    const syncOnline = () => {
      const state = channel.presenceState();
      setOnlineCount(Math.max(1, Object.keys(state).length));
    };

    channel
      .on("presence", { event: "sync" }, syncOnline)
      .on("presence", { event: "join" }, syncOnline)
      .on("presence", { event: "leave" }, syncOnline)
      .subscribe((status: string) => {
        if (status === "SUBSCRIBED") {
          void channel.track({ online_at: new Date().toISOString() });
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  return (
    <PresenceContext.Provider value={{ onlineCount }}>
      {children}
    </PresenceContext.Provider>
  );
}

export function usePresence() {
  return useContext(PresenceContext);
}
