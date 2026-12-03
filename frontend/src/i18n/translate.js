import en from "./en";
import bn from "./bn";

// The languages GLOBENTRA speaks. "label" is the language's own name (shown on the switch).
export const LANGUAGES = { en: { label: "English" }, bn: { label: "বাংলা" } };
export const DEFAULT_LANGUAGE = "en";
export const STORAGE_KEY = "globentra_lang";
const dictionaries = { en, bn };

export const isLanguage = (code) => Object.hasOwn(LANGUAGES, code);

// t("explore.showing", { from: 1, to: 9, total: 20 }) -> the text in the chosen language.
// A key missing in Bangla falls back to English, and a key missing everywhere shows the key
// itself (so a mistake is visible instead of an empty space). {name} parts are filled in.
export function translate(lang, key, vars) {
  const text = dictionaries[lang]?.[key] ?? en[key] ?? key;
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (vars[name] ?? match).toString());
}

// Numbers in the chosen language's digits: 25 -> "২৫" in Bangla.
export function formatNumber(lang, value, options) {
  return new Intl.NumberFormat(lang === "bn" ? "bn-BD" : "en-GB", options).format(value);
}

// A country name in the chosen language ("Germany" -> "জার্মানি"); unknown names stay as written.
export function countryLabel(lang, name) {
  if (!name || lang === "en") return name;
  return bn[`country:${name}`] ?? name;
}

// The page-title names (lib/pageTitles.js gives the English name; this translates it).
export function translateTitle(lang, englishName) {
  if (!englishName || lang === "en") return englishName;
  return bn[`title:${englishName}`] ?? englishName;
}
