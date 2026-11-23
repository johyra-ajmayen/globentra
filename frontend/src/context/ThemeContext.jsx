import { createContext, useContext, useEffect, useState } from "react";

const ThemeContext = createContext(null);
const STORAGE_KEY = "globentra_theme";

// Puts or removes the "dark" class on <html>. Our CSS roles react to that class.
function setRootTheme(theme) {
  const root = document.documentElement;
  root.classList.add("theme-transition"); // enables the soft fade
  root.classList.toggle("dark", theme === "dark");
  setTimeout(() => root.classList.remove("theme-transition"), 300);
}

export function ThemeProvider({ children }) {
  // The script in index.html already set the class, so we read it to start in sync
  const [theme, setTheme] = useState(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light"
  );

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* storage blocked: ignore */ }
    setRootTheme(next);
    setTheme(next);
  };

  // If the user never chose manually, follow the computer's theme when it changes
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e) => {
      let saved = null;
      try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* ignore */ }
      if (!saved) {
        const next = e.matches ? "dark" : "light";
        setRootTheme(next);
        setTheme(next);
      }
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

// Shortcut: const { theme, toggleTheme } = useTheme();
// eslint-disable-next-line react-refresh/only-export-components
export const useTheme = () => useContext(ThemeContext);