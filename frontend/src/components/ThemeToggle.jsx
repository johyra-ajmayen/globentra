import { Sun, Moon } from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import { useLanguage } from "../context/LanguageContext";

export default function ThemeToggle({ className = "flex" }) {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();
  const isDark = theme === "dark";

  return (
    <button
      onClick={toggleTheme}
      // aria-label is what screen readers announce for an icon-only button
      aria-label={isDark ? t("theme.toLight") : t("theme.toDark")}
      title={isDark ? t("theme.light") : t("theme.dark")}
      className={`${className} h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:bg-brand-soft hover:text-brand-text`}
    >
      {/* Show the icon of the mode you will switch TO */}
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}