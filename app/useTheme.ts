"use client";

import { useEffect, useState } from "react";

export type ThemePreference = "light" | "dark";

export const THEME_STORAGE_KEY = "fixit-theme";

function isThemePreference(value: string | null): value is ThemePreference {
  return value === "light" || value === "dark";
}

function applyTheme(preference: ThemePreference) {
  document.documentElement.dataset.theme = preference;
  document.documentElement.style.colorScheme = preference;
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemePreference>("light");

  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    const preference = isThemePreference(saved) ? saved : "light";
    // Restoring a browser-only preference necessarily happens after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setThemeState(preference);
    applyTheme(preference);
  }, []);

  function setTheme(preference: ThemePreference) {
    setThemeState(preference);
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    applyTheme(preference);
  }

  return { theme, setTheme };
}
