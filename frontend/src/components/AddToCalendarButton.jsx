import { CalendarPlus } from "lucide-react";
import { buildDeadlineIcs, downloadIcs, icsFileName } from "../lib/calendar";
import { useLanguage } from "../context/LanguageContext";
import { deadlineHover } from "../lib/opportunityOptions";

// "Add to calendar" for a deadline. Saves a .ics file the person opens in their calendar app.
// Shows nothing when there is no deadline. The event ends at the exact closing moment; its notes
// give the time in Bangladesh time and as the provider wrote it (task 11).
export default function AddToCalendarButton({ title, deadline, timeZone = "", details, url, uid, className = "", label = "" }) {
  const { t } = useLanguage();
  if (!deadline) return null;
  const handleClick = () => {
    const notes = [details, deadlineHover(deadline, timeZone)].filter(Boolean).join("\n");
    downloadIcs(icsFileName(title), buildDeadlineIcs({ title, deadline, details: notes, url, uid }));
  };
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
