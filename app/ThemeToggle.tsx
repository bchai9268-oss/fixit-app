"use client";

import { useTheme } from "./useTheme";

const modes = {
  light: { icon: "☀", th: "โหมดสว่าง", en: "Light mode" },
  dark: { icon: "☾", th: "โหมดมืด", en: "Dark mode" },
} as const;

type ThemeToggleProps = { language?: "th" | "en"; className?: string };

export default function ThemeToggle({ language = "th", className = "" }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();
  const current = modes[theme];
  const nextTheme = theme === "light" ? "dark" : "light";
  const next = modes[nextTheme];
  const label = language === "th" ? current.th : current.en;
  const nextLabel = language === "th" ? next.th : next.en;

  return (
    <button
      className={`theme-toggle ${className}`.trim()}
      type="button"
      onClick={() => setTheme(nextTheme)}
      aria-label={`${label} — ${language === "th" ? "เปลี่ยนเป็น" : "Switch to"} ${nextLabel}`}
      title={label}
    >
      <span aria-hidden="true">{current.icon}</span>
      <small>{theme === "light" ? "LIGHT" : "DARK"}</small>
    </button>
  );
}
