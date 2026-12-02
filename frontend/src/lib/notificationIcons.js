import { AlertCircle, CalendarClock, CheckCircle2, CreditCard, FileText, MessageSquare, RotateCcw, Bell, BellRing } from "lucide-react";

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
};
export const iconFor = (type) => notificationIcons[type] || Bell;

// "5 min ago", "3 h ago", "2 Dec"
export function timeAgo(iso) {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)} d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
