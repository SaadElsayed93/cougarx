"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "indigo" | "emerald" | "amber" | "rose" | "outline";
  hexColor?: string | null;
}

const variantClasses: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default:
    "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  indigo:
    "bg-indigo-500/12 text-indigo-600 dark:text-indigo-400 border-indigo-500/30",
  emerald:
    "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  amber:
    "bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/30",
  rose: "bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/30",
  outline:
    "bg-transparent text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700",
};

export function Badge({
  className,
  variant = "default",
  hexColor,
  style,
  children,
  ...props
}: BadgeProps) {
  const customStyle: React.CSSProperties | undefined = hexColor
    ? {
        backgroundColor: `${hexColor}20`,
        color: hexColor,
        borderColor: `${hexColor}4d`,
        ...style,
      }
    : style;

  return (
    <span
      style={customStyle}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap",
        !hexColor && variantClasses[variant],
        className
      )}
      {...props}
    >
      {hexColor && (
        <span
          className="h-1.5 w-1.5 rounded-full shrink-0"
          style={{ backgroundColor: hexColor }}
        />
      )}
      {children}
    </span>
  );
}
