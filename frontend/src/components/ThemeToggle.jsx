import { Sun, Moon } from "lucide-react";
import { useTheme } from "../context/ThemeContext";

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      onClick={toggleTheme}
      // aria-label is what screen readers announce for an icon-only button
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:bg-brand-soft hover:text-brand-text"
    >
      {/* Show the icon of the mode you will switch TO */}
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}