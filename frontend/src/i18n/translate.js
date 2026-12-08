import en from "./en";

// The languages GLOBENTRA speaks. "label" is the language's own name (shown on the switch).
export const LANGUAGES = { en: { label: "English" }, bn: { label: "বাংলা" } };
export const DEFAULT_LANGUAGE = "en";
export const STORAGE_KEY = "globentra_lang";

export const isLanguage = (code) => Object.hasOwn(LANGUAGES, code);

// Only the active language is downloaded (Phase 2, task 12). English is always here: it is the
// default and the fallback for any missing key. Bangla (its texts and the Bangla versions of the
// server's messages) is a separate file, fetched the first time Bangla is used.
const dictionaries = { en };
let serverMessagesBn = null;
const loaders = {
  bn: () =>
    Promise.all([import("./bn"), import("./serverMessages")]).then(([texts, server]) => {
      dictionaries.bn = texts.default;
      serverMessagesBn = server.serverMessageInBangla;
    }),
};
const pending = {};

export const isLanguageLoaded = (lang) => Boolean(dictionaries[lang]);

// Fetches a language's texts once (later calls reuse the same download). If it fails (e.g. no
// internet), the next call tries again; meanwhile the site simply shows English.
export function loadLanguage(lang) {
  if (!isLanguage(lang) || dictionaries[lang]) return Promise.resolve();
  pending[lang] ??= loaders[lang]().catch((error) => {
    delete pending[lang];
    throw error;
  });
  return pending[lang];
}

// Tests only: forget a downloaded language, to check what happens before it arrives.
export function unloadLanguageForTests(lang) {
  if (lang === DEFAULT_LANGUAGE) return;
  delete dictionaries[lang];
  delete pending[lang];
  if (lang === "bn") serverMessagesBn = null;
}

// The language saved on this device, or null if the person never chose here.
export function savedLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return isLanguage(saved) ? saved : null;
  } catch {
    return null; // storage blocked: English
  }
}

// t("explore.showing", { from: 1, to: 9, total: 20 }) -> the text in the chosen language.
// A key missing in Bangla (or Bangla not downloaded yet) falls back to English, and a key
// missing everywhere shows the key itself (so a mistake is visible instead of an empty space).
// {name} parts are filled in.
export function translate(lang, key, vars) {
  const text = dictionaries[lang]?.[key] ?? en[key] ?? key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] ?? match).toString());
}

// A server message in Bangla (i18n/serverMessages.js), once Bangla has been downloaded.
export const serverMessageInBangla = (message) => (serverMessagesBn ? serverMessagesBn(message) : message);

// Numbers in the chosen language's digits: 25 -> "২৫" in Bangla.
export function formatNumber(lang, value, options) {
  return new Intl.NumberFormat(lang === "bn" ? "bn-BD" : "en-GB", options).format(value);
}

// A country name in the chosen language ("Germany" -> "জার্মানি"); unknown names stay as written.
export function countryLabel(lang, name) {
  if (!name || lang === "en") return name;
  return dictionaries[lang]?.[`country:${name}`] ?? name;
}

// The page-title names (lib/pageTitles.js gives the English name; this translates it).
export function translateTitle(lang, englishName) {
  if (!englishName || lang === "en") return englishName;
  return dictionaries[lang]?.[`title:${englishName}`] ?? englishName;
}
