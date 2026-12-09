"use client";

import React from "react";
import { Languages, Moon, Sun } from "lucide-react";
import { useLanguage } from "@/components/providers/language-provider";
import { useTheme } from "@/components/providers/theme-provider";
import { Button } from "@/components/ui/button";

export function ThemeLangControls() {
  const { locale, toggleLocale, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="flex items-center gap-1.5">
      <Button
        variant="ghost"
        size="sm"
        onClick={toggleLocale}
        title={t.common.language}
        className="px-2.5 gap-1.5 font-semibold"
      >
        <Languages className="h-4 w-4 text-indigo-500 dark:text-indigo-400" />
        <span>{locale === "ar" ? "EN" : "عربي"}</span>
      </Button>

      <Button
        variant="ghost"
        size="icon"
        onClick={toggleTheme}
        title={theme === "dark" ? t.common.lightMode : t.common.darkMode}
        aria-label={theme === "dark" ? t.common.lightMode : t.common.darkMode}
      >
        {theme === "dark" ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4 text-indigo-600" />
        )}
      </Button>
    </div>
  );
}
