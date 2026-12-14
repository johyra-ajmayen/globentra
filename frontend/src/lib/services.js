import { BookOpenCheck, Briefcase, HeartPulse, House, Plane } from "lucide-react";

// Services beyond study abroad (Phase 6). Anyone can ask for free help with one of them on its
// page (/services/:kind); the team replies within 2 working days (backend:
// models/serviceInterest.js, Admin -> Service requests). Texts: "services.<kind>.*" in
// i18n/en.js and bn.js.
//   items: how many "services.<kind>.itemN" (what we help with)
//   ready: how many "services.<kind>.readyN" (what to have at hand)
//   tone:  the service's colour: a gradient for its banner, and a soft tile for its icon
export const SERVICES = [
  { kind: "medical", icon: HeartPulse, items: 6, ready: 5, tone: { banner: "from-rose-600 to-rose-800", tile: "bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" } },
  { kind: "travel", icon: Plane, items: 6, ready: 5, tone: { banner: "from-sky-600 to-sky-800", tile: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" } },
  { kind: "jobs", icon: Briefcase, items: 6, ready: 5, tone: { banner: "from-amber-600 to-amber-800", tile: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300" } },
  { kind: "academic", icon: BookOpenCheck, items: 6, ready: 5, tone: { banner: "from-emerald-600 to-emerald-800", tile: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" } },
  { kind: "relocation", icon: House, items: 6, ready: 5, tone: { banner: "from-indigo-600 to-indigo-800", tile: "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300" } },
];

export const serviceByKind = (kind) => SERVICES.find((s) => s.kind === kind) || null;

// Taka the way people in Bangladesh write it, with lakh grouping: "৳6,00,000" (Bangla digits in
// Bangla: "৳৬,০০,০০০").
export const formatTaka = (lang, value) =>
  `৳${new Intl.NumberFormat(lang === "bn" ? "bn-BD" : "en-IN", { maximumFractionDigits: 0 }).format(value)}`;

// The admin's English names (Admin -> Service requests).
export const SERVICE_ADMIN_NAMES = {
  medical: "Medical treatment", travel: "Travel", jobs: "Overseas jobs", academic: "Academic careers", relocation: "Relocation",
};

// A service option in the reader's language: in Bangla, each Bangla field that is filled in
// replaces the English one (an option may be only partly translated). `title` stays English as
// `enTitle`, because requests name the option the way the admin sees it.
export function localOption(option, lang) {
  const local = { ...option, enTitle: option.title };
  if (lang !== "bn" || !option.bn) return local;
  for (const [key, value] of Object.entries(option.bn)) {
    if (Array.isArray(value) ? value.length : value) local[key] = value;
  }
  return local;
}
