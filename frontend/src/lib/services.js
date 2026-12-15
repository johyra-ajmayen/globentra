import { BookOpenCheck, Briefcase, GraduationCap, HeartPulse, House, Plane } from "lucide-react";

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

// All six services a person can say they need (after sign-up, in settings, on the dashboard).
// Study abroad lives in Explore and the study tools; the other five on /services/:kind.
export const SERVICE_CHOICES = [
  { kind: "study", icon: GraduationCap, title: "services.studentsTitle", to: "/opportunities", tile: "bg-brand-soft text-brand-text" },
  ...SERVICES.map(({ kind, icon, tone }) => ({ kind, icon, title: `services.${kind}.title`, to: `/services/${kind}`, tile: tone.tile })),
];
// No choice yet (older accounts) counts as "everything", so nothing disappears for them.
export const wantsStudy = (user) => !user?.serviceInterests?.length || user.serviceInterests.includes("study");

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

// Service enquiries (cases): statuses in the order a case usually moves, and the admin's English
// names for them (customers see i18n "enquiry.status.*"). Same list as backend
// models/serviceInterest.js ENQUIRY_STATUSES.
export const ENQUIRY_STATUS_ADMIN = {
  new: "New", acknowledged: "Acknowledged", "under-review": "Under review", "waiting-customer": "Waiting for customer",
  proposal: "Options prepared", "awaiting-decision": "Awaiting customer decision", "in-progress": "In progress",
  completed: "Completed", closed: "Closed", cancelled: "Cancelled",
};
export const FINAL_ENQUIRY_STATUSES = ["completed", "closed", "cancelled"];

// The short service-specific questions on the request form (backend DETAIL_KEYS), and the
// admin's English names for the answers. Customers see i18n "services.detail.<key>".
export const ENQUIRY_DETAILS = {
  medical: ["patient", "area"], travel: ["dates", "travellers", "budget"], jobs: ["field", "experience"],
  academic: ["position", "field"], relocation: ["moving", "purpose"],
};
export const ENQUIRY_DETAIL_ADMIN = {
  patient: "Who needs care", area: "Treatment area", dates: "Travel dates", travellers: "Travellers", budget: "Budget",
  field: "Field", experience: "Experience", position: "Position type", moving: "Who is moving", purpose: "Purpose",
};
