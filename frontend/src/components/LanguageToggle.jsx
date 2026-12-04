import { Languages } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { LANGUAGES } from "../i18n/translate";

// Switches between English and Bangla. The button shows the OTHER language in its own script
// ("বাংলা" / "English"), marked with lang= so screen readers pronounce it correctly.
export default function LanguageToggle({ className = "" }) {
  const { lang, setLang, t } = useLanguage();
  const other = lang === "bn" ? "en" : "bn";
  return (
    <button
      type="button"
      onClick={() => setLang(other)}
      title={t("lang.switchTitle")}
      className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2 text-sm font-medium sm:px-2.5 text-ink-muted transition hover:bg-brand-soft hover:text-brand-text ${className}`}
    >
      <Languages size={16} aria-hidden="true" className="hidden sm:block" />
      <span lang={other}>{LANGUAGES[other].label}</span>
    </button>
  );
}
