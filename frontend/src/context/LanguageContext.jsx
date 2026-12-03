import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_LANGUAGE, STORAGE_KEY, countryLabel, formatNumber, isLanguage, translate } from "../i18n/translate";
import { formatDate } from "../lib/opportunityOptions";

// Which language the site is shown in (English or Bangla), remembered in this browser.
// Components call: const { t, lang, setLang } = useLanguage();  then  t("nav.signIn")
// Also: n(25) -> "২৫", country("Germany") -> "জার্মানি", date(iso) -> "৩১ মার্চ, ২০২৭" (in Bangla).

// The saved choice on this device, or null if the person never chose here.
const readSaved = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isLanguage(saved) ? saved : null;
  } catch {
    return null; // storage blocked: English
  }
};

// chosen: true once a language was picked ON THIS DEVICE (then it also wins over the account's).
const valueFor = (lang, setLang, chosen = false) => ({
  lang,
  setLang,
  chosen,
  t: (key, vars) => translate(lang, key, vars),
  n: (value, options) => formatNumber(lang, value, options),
  country: (name) => countryLabel(lang, name),
  date: (iso) => formatDate(iso, lang),
});

// Without a provider (e.g. a component tested on its own) everything is simply English.
const LanguageContext = createContext(valueFor(DEFAULT_LANGUAGE, () => {}));

export function LanguageProvider({ children }) {
  const [state, setState] = useState(() => {
    const saved = readSaved();
    return { lang: saved || DEFAULT_LANGUAGE, chosen: Boolean(saved) };
  });
  const { lang, chosen } = state;

  const setLang = useCallback((next) => {
    if (!isLanguage(next)) return;
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* storage blocked: still switch */ }
    setState({ lang: next, chosen: true });
  }, []);

  // <html lang="bn">: screen readers pronounce the text correctly, browsers pick the right
  // font and hyphenation, and search engines know the language (WCAG 3.1.1).
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(() => valueFor(lang, setLang, chosen), [lang, setLang, chosen]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useLanguage = () => useContext(LanguageContext);
