import { BANGLADESH_TIME_ZONE } from "./opportunityOptions";

// Shared by the student page (pages/ConsultationsPage.jsx) and the admin page
// (pages/admin/AdminConsultations.jsx). Consultation times are ALWAYS shown in Bangladesh time,
// whatever the computer's clock says, because that is how the advisor sets them.

// Which service a consultation is for, and the topics of each (same lists as the backend:
// models/consultation.js). The student page uses t(`consult.service.<id>`) / t(`consult.topic.<id>`).
export const CONSULTATION_SERVICES = ["study", "medical", "travel", "jobs", "academic", "relocation"];
export const TOPICS_BY_SERVICE = {
  study: ["choosing", "funding", "documents", "visa", "other"],
  medical: ["hospital", "cost", "documents", "visa", "other"],
  travel: ["planning", "tickets", "documents", "visa", "other"],
  jobs: ["jobSearch", "cv", "documents", "visa", "other"],
  academic: ["positions", "research", "documents", "visa", "other"],
  relocation: ["housing", "settling", "documents", "visa", "other"],
};
export const CONSULTATION_TOPICS = TOPICS_BY_SERVICE.study;

// Admin pages are in English.
export const SERVICE_LABELS = {
  study: "Study abroad", medical: "Medical treatment", travel: "Travel", jobs: "Overseas jobs", academic: "Academic careers", relocation: "Relocation",
};
export const TOPIC_LABELS = {
  choosing: "Choosing a country or university",
  funding: "Scholarships and funding",
  documents: "Documents and paperwork",
  visa: "Visa",
  other: "Something else",
  hospital: "Choosing a hospital or doctor",
  cost: "Treatment costs",
  planning: "Planning the trip",
  tickets: "Tickets and hotels",
  jobSearch: "Finding a job abroad",
  cv: "CV and job interviews",
  positions: "Academic jobs and positions",
  research: "Research and publishing",
  housing: "Finding a home",
  settling: "Settling in (bank, school, transport)",
};

const locale = (lang) => (lang === "bn" ? "bn-BD" : "en-GB");
const zone = { timeZone: BANGLADESH_TIME_ZONE };

// "Sat, 13 Dec 2026, 4:00 pm"
export const formatSlot = (iso, lang = "en") =>
  new Date(iso).toLocaleString(locale(lang), { ...zone, weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });

// "4:00 pm"
export const formatSlotTime = (iso, lang = "en") =>
  new Date(iso).toLocaleTimeString(locale(lang), { ...zone, hour: "numeric", minute: "2-digit", hour12: true });

// "Saturday, 13 December"
export const formatSlotDay = (iso, lang = "en") =>
  new Date(iso).toLocaleDateString(locale(lang), { ...zone, weekday: "long", day: "numeric", month: "long" });

// { day: "13", month: "Dec" }: for the calendar-style date tile.
export const slotDateParts = (iso, lang = "en") => ({
  day: new Date(iso).toLocaleDateString(locale(lang), { ...zone, day: "numeric" }),
  month: new Date(iso).toLocaleDateString(locale(lang), { ...zone, month: "short" }),
});

// "2026-12-13": the day in Bangladesh, for grouping slots by day.
export const slotDayKey = (iso) => new Date(iso).toLocaleDateString("en-CA", zone);

// The slot start times the admin form will create, as "16:00", "16:30"... (same rule as the
// backend's slotTimes: only whole slots that end by the end time).
export function previewSlots(from, to, minutes) {
  const toMin = (hhmm) => (/^\d{2}:\d{2}$/.test(hhmm || "") ? Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)) : null);
  const start = toMin(from);
  const end = toMin(to);
  const step = Number(minutes);
  if (start === null || end === null || !step) return [];
  const pad = (n) => String(n).padStart(2, "0");
  const times = [];
  for (let m = start; m + step <= end && times.length < 100; m += step) times.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
  return times;
}

// "16:30" -> "4:30 pm"
export function clockLabel(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}
