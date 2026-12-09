"use client";

import React from "react";
import {
  Award,
  BadgeCheck,
  Crown,
  Gem,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/components/providers/language-provider";
import type { Profile, VerificationTier } from "@/types/database";

export const VERIFICATION_TIERS: {
  value: Exclude<VerificationTier, "owner" | null>;
  labelAr: string;
  labelEn: string;
}[] = [
  { value: "verified", labelAr: "موثّق", labelEn: "Verified" },
  { value: "pro", labelAr: "موثّق PRO", labelEn: "Verified PRO" },
  { value: "partner", labelAr: "شريك", labelEn: "Partner" },
  { value: "vip", labelAr: "VIP مميز", labelEn: "VIP" },
  { value: "staff", labelAr: "إدارة", labelEn: "Staff" },
];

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

  const tier: Exclude<VerificationTier, null> = isOwner
    ? "owner"
    : profile.verification_tier ?? "verified";

  const iconSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  const config: Record<
    Exclude<VerificationTier, null>,
    {
      labelAr: string;
      labelEn: string;
      pillClass: string;
      icon: React.ReactNode;
    }
  > = {
    owner: {
      labelAr: "صاحب السيرفر",
      labelEn: "Server Owner",
      pillClass:
        "bg-amber-500/15 border-amber-500/40 text-amber-600 dark:text-amber-400",
      icon: <Crown className={cn(iconSize, "text-amber-500 fill-amber-500/25")} />,
    },
    verified: {
      labelAr: "موثّق",
      labelEn: "Verified",
      pillClass:
        "bg-sky-500/15 border-sky-500/40 text-sky-600 dark:text-sky-400",
      icon: (
        <BadgeCheck className={cn(iconSize, "text-sky-500 fill-sky-500/20")} />
      ),
    },
    pro: {
      labelAr: "موثّق PRO",
      labelEn: "Verified PRO",
      pillClass:
        "bg-violet-500/15 border-violet-500/40 text-violet-600 dark:text-violet-400",
      icon: (
        <Zap className={cn(iconSize, "text-violet-500 fill-violet-500/25")} />
      ),
    },
    partner: {
      labelAr: "شريك",
      labelEn: "Partner",
      pillClass:
        "bg-emerald-500/15 border-emerald-500/40 text-emerald-600 dark:text-emerald-400",
      icon: (
        <ShieldCheck
          className={cn(iconSize, "text-emerald-500 fill-emerald-500/20")}
        />
      ),
    },
    vip: {
      labelAr: "VIP مميز",
      labelEn: "VIP",
      pillClass:
        "bg-rose-500/15 border-rose-500/40 text-rose-600 dark:text-rose-400",
      icon: <Gem className={cn(iconSize, "text-rose-500 fill-rose-500/20")} />,
    },
    staff: {
      labelAr: "إدارة",
      labelEn: "Staff",
      pillClass:
        "bg-indigo-500/15 border-indigo-500/40 text-indigo-600 dark:text-indigo-400",
      icon: (
        <Award className={cn(iconSize, "text-indigo-500 fill-indigo-500/20")} />
      ),
    },
  };

  const meta = config[tier] ?? config.verified;
  const label = locale === "ar" ? meta.labelAr : meta.labelEn;

  return (
    <span
      title={label}
      className={cn(
        "inline-flex items-center gap-1 shrink-0",
        showLabel &&
          `rounded-full border px-2 py-0.5 text-[11px] font-bold ${meta.pillClass}`,
        className
      )}
    >
      {meta.icon}
      {showLabel && <span>{label}</span>}
    </span>
  );
}
