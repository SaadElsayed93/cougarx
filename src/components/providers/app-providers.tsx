"use client";

import React from "react";
import { Toaster } from "sonner";
import { ThemeProvider, useTheme } from "./theme-provider";
import { LanguageProvider, useLanguage } from "./language-provider";
import { PresenceProvider } from "./presence-tracker";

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
        <PresenceProvider>
          {children}
          <ThemedToaster />
        </PresenceProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
