import { BookOpenCheck, Briefcase, GraduationCap, HeartPulse, House, Plane } from "lucide-react";

// Services beyond study abroad (Phase 6). Anyone can ask for free help with one of them on its
// page (/services/:kind); the team replies within 2 working days (backend:
// models/serviceInterest.js, Admin -> Service requests). Texts: "services.<kind>.*" in
// i18n/en.js and bn.js.
//   items: how many "services.<kind>.itemN" (what we help with)
//   ready: how many "services.<kind>.readyN" (what to have at hand)
//   tone:  the service's colour: a gradient for its banner, and a soft tile for its icon
export const SERVICES = [
  { kind: "medical", icon: HeartPulse, items: 6, ready: 5, tone: { banner: "from-[#A04E7C] to-[#3B2D5E]", tile: "bg-[#F5E8EF] text-[#8A3F69] dark:bg-[#A04E7C]/25 dark:text-[#E7AFCD]" } },
  { kind: "travel", icon: Plane, items: 6, ready: 5, tone: { banner: "from-[#46679F] to-[#3B2D5E]", tile: "bg-[#E7EDF6] text-[#3B5788] dark:bg-[#46679F]/25 dark:text-[#A9C1E8]" } },
  { kind: "jobs", icon: Briefcase, items: 6, ready: 5, tone: { banner: "from-[#56647D] to-[#3B2D5E]", tile: "bg-[#EAEDF2] text-[#4A566C] dark:bg-[#56647D]/25 dark:text-[#BCC6D8]" } },
  { kind: "academic", icon: BookOpenCheck, items: 6, ready: 5, tone: { banner: "from-[#3B7F77] to-[#3B2D5E]", tile: "bg-[#E3F0EE] text-[#2F6A63] dark:bg-[#3B7F77]/25 dark:text-[#9FD3CB]" } },
  { kind: "relocation", icon: House, items: 6, ready: 5, tone: { banner: "from-[#8A672B] to-[#3B2D5E]", tile: "bg-[#F4EDE0] text-[#7A5A22] dark:bg-[#8A672B]/25 dark:text-[#E5C98F]" } },
];

export const serviceByKind = (kind) => SERVICES.find((s) => s.kind === kind) || null;

// Study abroad as a paid request ("Apply and pay" on the Pricing page). It has no /services page
// (study abroad lives in Explore), but its requests are cases like the others (STU-1001).
export const STUDY_SERVICE = { kind: "study", icon: GraduationCap, tone: { banner: "from-[#3B2D5E] to-[#1F1838]", tile: "bg-brand-soft text-brand-text" } };
// Every service that has requests (cases): the five service pages and study abroad.
export const CASE_SERVICES = [...SERVICES, STUDY_SERVICE];
export const caseServiceByKind = (kind) => CASE_SERVICES.find((s) => s.kind === kind) || null;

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
  medical: "Medical treatment", travel: "Travel", jobs: "Overseas jobs", academic: "Academic careers", relocation: "Relocation", study: "Study abroad",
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

// A service package in the reader's language: its Bangla text where the admin wrote one (parts and
// exclusions only when every one of them is translated, so the lists never mix). partNames: the
// parts as text; enTitle: the English title.
export function localPackage(pkg, lang) {
  const local = { ...pkg, enTitle: pkg.title, partNames: (pkg.parts || []).map((p) => p.name) };
  const bn = pkg.bn;
  if (lang !== "bn" || !bn) return local;
  for (const key of ["title", "summary", "duration", "tag"]) if (bn[key]) local[key] = bn[key];
  const full = (list, english) => Array.isArray(list) && list.length === english.length && list.every(Boolean);
  if (full(bn.parts, local.partNames)) local.partNames = bn.parts;
  if (full(bn.excludes, pkg.excludes || [])) local.excludes = bn.excludes;
  if (full(bn.requirements, pkg.requirements || [])) local.requirements = bn.requirements;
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
  academic: ["position", "field"], relocation: ["moving", "purpose"], study: ["level", "subject"],
};
export const ENQUIRY_DETAIL_ADMIN = {
  patient: "Who needs care", area: "Treatment area", dates: "Travel dates", travellers: "Travellers", budget: "Budget",
  field: "Field", experience: "Experience", position: "Position type", moving: "Who is moving", purpose: "Purpose",
  level: "Study level", subject: "Subject",
};
