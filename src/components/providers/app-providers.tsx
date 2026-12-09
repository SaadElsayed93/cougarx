"use client";

import React from "react";
import { Toaster } from "sonner";
import { ThemeProvider, useTheme } from "./theme-provider";
import { LanguageProvider, useLanguage } from "./language-provider";

function ThemedToaster() {
  const { theme } = useTheme();
  const { dir } = useLanguage();
  return (
    <Toaster
      theme={theme}
      dir={dir}
      position={dir === "rtl" ? "bottom-left" : "bottom-right"}
      richColors
      closeButton
    />
  );
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <LanguageProvider>
        {children}
        <ThemedToaster />
      </LanguageProvider>
    </ThemeProvider>
  );
}
