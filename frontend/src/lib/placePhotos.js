import { PHOTOS } from "./photoCredits";

// Real photos for countries and topics (openly licensed, from Wikimedia Commons; credits on
// /photo-credits). Used when an opportunity has no photo of its own. Pages always draw the
// original illustration underneath, so a missing photo never leaves an empty box.

// How admins may type a country -> the photo's name.
const ALIASES = {
  uk: "united-kingdom", england: "united-kingdom", scotland: "united-kingdom", "great britain": "united-kingdom",
  usa: "united-states", us: "united-states", "united states of america": "united-states", america: "united-states",
  holland: "netherlands", "the netherlands": "netherlands",
  korea: "south-korea", "republic of korea": "south-korea",
  turkey: "turkiye", "türkiye": "turkiye",
  czechia: "czech-republic",
  "hong kong sar": "hong-kong",
  "brunei darussalam": "brunei",
  uae: "united-arab-emirates", "u.a.e.": "united-arab-emirates", emirates: "united-arab-emirates",
  ceylon: "sri-lanka",
};

const slugOf = (name) =>
  String(name || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// The photo for a country name, or null. "Europe (multiple countries)" -> the Europe photo,
// "International (UN duty stations)" -> the international photo.
export function countryPhoto(country) {
  const text = String(country || "").trim().toLowerCase();
  if (!text) return null;
  const key = ALIASES[text] || slugOf(text);
  if (PHOTOS[key]) return PHOTOS[key];
  const firstWord = slugOf(text.split(/[\s(,]/)[0]); // "Europe (partner universities)" -> "europe"
  return PHOTOS[ALIASES[firstWord] || firstWord] || null;
}

// Kinds of opportunity whose topic photo has a different name.
const TYPE_PHOTO = { course: "online", destination: "international" };

// The photo for an opportunity without its own image: its country, otherwise its kind
// (scholarship, university, online course...), otherwise a general university photo.
export function photoForOpportunity(item) {
  if (!item) return null;
  return countryPhoto(item.country) || PHOTOS[TYPE_PHOTO[item.type] || item.type] || PHOTOS.university || null;
}

export const photoBySlug = (slug) => PHOTOS[slug] || null;

// The photo for a service (medical, travel, jobs, academic, relocation; study = a university).
export const servicePhoto = (kind) => PHOTOS[kind === "study" ? "university" : kind] || null;
