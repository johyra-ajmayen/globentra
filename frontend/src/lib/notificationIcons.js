import { AlertCircle, CalendarClock, CheckCircle2, CreditCard, FileText, Mail, MessageSquare, RotateCcw, Bell, Users, BellRing, Wrench, Video, LifeBuoy, Clock, Inbox } from "lucide-react";

// An icon for each notification type (matches backend/src/models/notification.js).
export const notificationIcons = {
  "request-status": CheckCircle2,
  "request-file": FileText,
  "request-new": AlertCircle,
  "request-reply": MessageSquare,
  "payment-success": CreditCard,
  "payment-refund": RotateCcw,
  "application-deadline": CalendarClock,
  "opportunity-match": BellRing,
  "contact-message": Mail,
  "service-interest": Clock,
  "service-enquiry": Inbox,
  "maintenance": Wrench,
  "community": Users,
  "consultation": Video,
  "support": LifeBuoy,
};
export const iconFor = (type) => notificationIcons[type] || Bell;

const ENGLISH = { "time.justNow": "just now", "time.min": "{n} min ago", "time.hour": "{n} h ago", "time.day": "{n} d ago" };
const english = (key, vars = {}) => ENGLISH[key].replace("{n}", vars.n);

// "5 min ago", "3 h ago", "2 Dec". Pass { t, n, lang } from useLanguage() for Bangla.
export function timeAgo(iso, { t = english, n = String, lang = "en" } = {}) {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return t("time.justNow");
  if (seconds < 3600) return t("time.min", { n: n(Math.floor(seconds / 60)) });
  if (seconds < 86400) return t("time.hour", { n: n(Math.floor(seconds / 3600)) });
  if (seconds < 7 * 86400) return t("time.day", { n: n(Math.floor(seconds / 86400)) });
  return new Date(iso).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short" });
}
