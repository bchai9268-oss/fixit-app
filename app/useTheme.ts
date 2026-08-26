"use client";

import { useEffect, useState } from "react";

export type ThemePreference = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "fixit-theme";

function isThemePreference(value: string | null): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

function resolveTheme(preference: ThemePreference) {
  if (preference !== "system") return preference;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(preference: ThemePreference) {
  const resolved = resolveTheme(preference);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemePreference>("system");

  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    const preference = isThemePreference(saved) ? saved : "system";
    // Restoring a browser-only preference necessarily happens after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setThemeState(preference);
    applyTheme(preference);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleSystemTheme = () => {
      const current = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (!current || current === "system") applyTheme("system");
    };
    media.addEventListener("change", handleSystemTheme);
    return () => media.removeEventListener("change", handleSystemTheme);
  }, []);

  function setTheme(preference: ThemePreference) {
    setThemeState(preference);
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    applyTheme(preference);
  }

  return { theme, setTheme };
}
