import { useLanguage } from "../context/LanguageContext";
import { deadlineHover, formatDeadline } from "../lib/opportunityOptions";

// A deadline in Bangladesh time, e.g. "1 Apr 2027, 3:59 am (Bangladesh time)" (Phase 2, task 11).
// Hovering shows the provider's own wording ("31 Mar 2027, 23:59 (Berlin)"); screen readers hear it too.
// value: the exact moment (ISO text); timeZone: the zone the deadline was written in.
// labelKey: optional sentence with a {date} place, e.g. "country.deadline" ("deadline {date}").
const MARK = "\u0000";

export default function DeadlineTime({ value, timeZone, labelKey = "", className = "" }) {
  const { t, lang } = useLanguage();
  if (!value) return null;
  const hover = deadlineHover(value, timeZone, { t, lang });
  const [before = "", after = ""] = labelKey ? t(labelKey, { date: MARK }).split(MARK) : [];
  return (
    <>
      {before}
      <time dateTime={new Date(value).toISOString()} title={hover} className={className}>
        {formatDeadline(value, lang)} ({t("deadline.bd")})
        <span className="sr-only">. {hover}</span>
      </time>
      {after}
    </>
  );
}
