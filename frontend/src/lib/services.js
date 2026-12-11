import { BookOpenCheck, Briefcase, HeartPulse, House, Plane } from "lucide-react";

// Services beyond study abroad (Phase 6). They are UPCOMING: GLOBENTRA does not offer them yet,
// so their pages describe what is planned and let people join a waitlist (backend:
// models/serviceInterest.js). Texts: "services.<kind>.*" in i18n/en.js and bn.js.
// items: how many "services.<kind>.itemN" texts describe what is planned.
export const UPCOMING_SERVICES = [
  { kind: "medical", icon: HeartPulse, items: 6 },
  { kind: "travel", icon: Plane, items: 6 },
  { kind: "jobs", icon: Briefcase, items: 6 },
  { kind: "academic", icon: BookOpenCheck, items: 6 },
  { kind: "relocation", icon: House, items: 6 },
];

export const serviceByKind = (kind) => UPCOMING_SERVICES.find((s) => s.kind === kind) || null;

// The admin's English names (Admin -> Service waitlist).
export const SERVICE_ADMIN_NAMES = {
  medical: "Medical treatment", travel: "Travel", jobs: "Overseas jobs", academic: "Academic careers", relocation: "Relocation",
};
