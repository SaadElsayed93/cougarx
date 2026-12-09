"use client";

import React from "react";
import { BadgeCheck, Crown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";
import type { Profile } from "@/types/database";

interface VerifiedBadgeProps {
  profile?: Pick<
    Profile,
    "is_owner" | "is_verified" | "verification_tier"
  > | null;
  size?: "sm" | "md";
  showLabel?: boolean;
  className?: string;
}

export function VerifiedBadge({
  profile,
  size = "sm",
  showLabel = false,
  className,
}: VerifiedBadgeProps) {
  const { locale } = useLanguage();
  if (!profile) return null;

  const isOwner = Boolean(profile.is_owner);
  const isVerified = Boolean(profile.is_verified || isOwner);

  if (!isVerified) return null;

  const iconSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  if (isOwner) {
    const label = locale === "ar" ? "صاحب السيرفر" : "Server Owner";
    return (
      <span
        title={label}
        className={cn(
          "inline-flex items-center gap-1 shrink-0",
          showLabel &&
            "rounded-full bg-amber-500/15 border border-amber-500/40 px-2 py-0.5 text-[11px] font-bold text-amber-500 dark:text-amber-400",
          className
        )}
      >
        <Crown className={cn(iconSize, "text-amber-500 fill-amber-500/25")} />
        {showLabel && <span>{label}</span>}
      </span>
    );
  }

  const isPro = profile.verification_tier === "pro";
  const label = isPro
    ? locale === "ar"
      ? "موثّق PRO"
      : "Verified PRO"
    : locale === "ar"
      ? "حساب موثّق"
      : "Verified";

  return (
    <span
      title={label}
      className={cn(
        "inline-flex items-center gap-1 shrink-0",
        showLabel &&
          (isPro
            ? "rounded-full bg-violet-500/15 border border-violet-500/40 px-2 py-0.5 text-[11px] font-bold text-violet-500 dark:text-violet-400"
            : "rounded-full bg-sky-500/15 border border-sky-500/40 px-2 py-0.5 text-[11px] font-bold text-sky-500 dark:text-sky-400"),
        className
      )}
    >
      <BadgeCheck
        className={cn(
          iconSize,
          isPro
            ? "text-violet-500 fill-violet-500/20"
            : "text-sky-500 fill-sky-500/20"
        )}
      />
      {showLabel && <span>{label}</span>}
    </span>
  );
}
