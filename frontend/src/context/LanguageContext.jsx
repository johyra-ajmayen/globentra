import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_LANGUAGE, STORAGE_KEY, countryLabel, formatNumber, isLanguage, isLanguageLoaded, loadLanguage, savedLanguage, translate,
} from "../i18n/translate";
import { formatDate } from "../lib/opportunityOptions";

// Which language the site is shown in (English or Bangla), remembered in this browser.
// Components call: const { t, lang, setLang } = useLanguage();  then  t("nav.signIn")
// Also: n(25) -> "২৫", country("Germany") -> "জার্মানি", date(iso) -> "৩১ মার্চ, ২০২৭" (in Bangla).

// Only the active language's texts are downloaded (i18n/translate.js). main.jsx fetches a saved
// Bangla choice before the first paint; after a switch, the texts stay English for the moment
// Bangla takes to arrive. "lang" is always the CHOSEN language (the account sync relies on it).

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
    const saved = savedLanguage();
    return { lang: saved || DEFAULT_LANGUAGE, chosen: Boolean(saved) };
  });
  const { lang, chosen } = state;
  const ready = isLanguageLoaded(lang);
  const [, setDownloads] = useState(0); // counts finished downloads, to draw the page again

  // Fetch the chosen language's texts when they are not here yet.
  useEffect(() => {
    if (ready) return;
    let live = true;
    loadLanguage(lang)
      .then(() => { if (live) setDownloads((count) => count + 1); })
      .catch(() => {}); // offline: stay in English; switching again tries again
    return () => { live = false; };
  }, [lang, ready]);

  const setLang = useCallback((next) => {
    if (!isLanguage(next)) return;
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* storage blocked: still switch */ }
    setState({ lang: next, chosen: true });
  }, []);

  // <html lang="bn">: screen readers pronounce the text correctly, browsers pick the right
  // font and hyphenation, and search engines know the language (WCAG 3.1.1).
  // Until Bangla has arrived the texts are English, so the page says so.
  useEffect(() => {
    document.documentElement.lang = ready ? lang : DEFAULT_LANGUAGE;
  }, [lang, ready]);

  // "ready" is in the list so every page is drawn again with the new texts once they arrive.
  const value = useMemo(() => valueFor(lang, setLang, chosen), [lang, setLang, chosen, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useLanguage = () => useContext(LanguageContext);
