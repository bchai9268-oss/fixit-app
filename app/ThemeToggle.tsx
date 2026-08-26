"use client";

import { useTheme, type ThemePreference } from "./useTheme";

const modes: Array<{ value: ThemePreference; icon: string; th: string; en: string }> = [
  { value: "system", icon: "◐", th: "ตามระบบ", en: "System theme" },
  { value: "light", icon: "☀", th: "โหมดสว่าง", en: "Light mode" },
  { value: "dark", icon: "☾", th: "โหมดมืด", en: "Dark mode" },
];

type ThemeToggleProps = { language?: "th" | "en"; className?: string };

export default function ThemeToggle({ language = "th", className = "" }: ThemeToggleProps) {
  const { theme, setTheme } = useTheme();
  const currentIndex = modes.findIndex((mode) => mode.value === theme);
  const current = modes[currentIndex] ?? modes[0];
  const next = modes[(currentIndex + 1) % modes.length];
  const label = language === "th" ? current.th : current.en;
  const nextLabel = language === "th" ? next.th : next.en;

  return (
    <button
      className={`theme-toggle ${className}`.trim()}
      type="button"
      onClick={() => setTheme(next.value)}
      aria-label={`${label} — ${language === "th" ? "เปลี่ยนเป็น" : "Switch to"} ${nextLabel}`}
      title={label}
    >
      <span aria-hidden="true">{current.icon}</span>
      <small>{theme === "system" ? "AUTO" : theme === "light" ? "LIGHT" : "DARK"}</small>
    </button>
  );
}
