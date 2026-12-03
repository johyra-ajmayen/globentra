import { CalendarPlus } from "lucide-react";
import { buildDeadlineIcs, downloadIcs, icsFileName } from "../lib/calendar";
import { useLanguage } from "../context/LanguageContext";

// "Add to calendar" for a deadline. Saves a .ics file the person opens in their calendar app.
// Shows nothing when there is no deadline.
export default function AddToCalendarButton({ title, deadline, details, url, uid, className = "", label = "" }) {
  const { t } = useLanguage();
  if (!deadline) return null;
  const handleClick = () =>
    downloadIcs(icsFileName(title), buildDeadlineIcs({ title, deadline, details, url, uid }));
  return (
    <button
      type="button"
      onClick={handleClick}
      className={className || "inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-brand-soft"}
    >
      <CalendarPlus size={15} aria-hidden="true" /> {label || t("calendar.add")}
    </button>
  );
}
