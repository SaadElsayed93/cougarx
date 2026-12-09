"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";

interface OAuthButtonsProps {
  nextUrl?: string;
}

export function OAuthButtons({ nextUrl = "/" }: OAuthButtonsProps) {
  const { t } = useLanguage();
  const [loadingProvider, setLoadingProvider] = useState<
    "google" | "facebook" | null
  >(null);

  const signInWith = async (provider: "google" | "facebook") => {
    setLoadingProvider(provider);
    try {
      const supabase = createClient();
      const origin = window.location.origin;
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`,
        },
      });
      if (error) {
        toast.error(error.message);
        setLoadingProvider(null);
      }
    } catch {
      toast.error("OAuth sign-in failed");
      setLoadingProvider(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative flex items-center">
        <div className="flex-1 border-t border-zinc-200 dark:border-zinc-800" />
        <span className="px-3 text-xs text-zinc-400 dark:text-zinc-500">
          {t.auth.orContinueWith}
        </span>
        <div className="flex-1 border-t border-zinc-200 dark:border-zinc-800" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <Button
          variant="outline"
          size="md"
          loading={loadingProvider === "google"}
          disabled={loadingProvider !== null}
          onClick={() => signInWith("google")}
          className="w-full"
        >
          {loadingProvider !== "google" && (
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4-3.1Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
              />
            </svg>
          )}
          <span className="truncate">Google</span>
        </Button>

        <Button
          variant="outline"
          size="md"
          loading={loadingProvider === "facebook"}
          disabled={loadingProvider !== null}
          onClick={() => signInWith("facebook")}
          className="w-full"
        >
          {loadingProvider !== "facebook" && (
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#1877F2"
                d="M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07c0 6.02 4.39 11.01 10.13 11.93v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.69.24 2.69.24v2.97h-1.52c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.08 24 18.09 24 12.07Z"
              />
            </svg>
          )}
          <span className="truncate">Facebook</span>
        </Button>
      </div>
    </div>
  );
}
