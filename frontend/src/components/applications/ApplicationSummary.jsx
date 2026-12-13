import { useState } from "react";
import { Award, CalendarClock, Hourglass, PenLine } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

const DAY = 24 * 60 * 60 * 1000;

// Four friendly tiles above the list: what is in progress, what waits for an answer, offers,
// and the very next deadline. Counted from the list on screen, so they change at once.
export default function ApplicationSummary({ applications }) {
  const { t, n } = useLanguage();
  const [now] = useState(() => Date.now()); // read once when shown (rendering stays pure)
  const count = (statuses) => applications.filter((a) => statuses.includes(a.status)).length;

  // The nearest deadline still ahead, among applications still being prepared.
  const next = applications
    .filter((a) => ["planning", "preparing"].includes(a.status) && a.deadline && new Date(a.deadline).getTime() > now)
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))[0];
  const daysLeft = next ? Math.ceil((new Date(next.deadline).getTime() - now) / DAY) : null;

  const tiles = [
    { key: "progress", icon: PenLine, label: t("apps.sum.progress"), value: n(count(["planning", "preparing"])) },
    { key: "waiting", icon: Hourglass, label: t("apps.sum.waiting"), value: n(count(["submitted", "interview"])) },
    { key: "offers", icon: Award, label: t("apps.sum.offers"), value: n(count(["offer"])) },
    {
      key: "next",
      icon: CalendarClock,
      label: t("apps.sum.next"),
      value: next ? (daysLeft <= 1 ? t("apps.sum.today") : t("apps.sum.days", { n: n(daysLeft) })) : "—",
      detail: next ? next.title : t("apps.sum.none"),
      urgent: next && daysLeft <= 7,
    },
  ];

  return (
    <ul className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label={t("apps.sum.label")}>
      {tiles.map(({ key, icon: Icon, label, value, detail, urgent }) => (
        <li key={key} className="animate-fade-in rounded-2xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0">
          <div className="flex items-center gap-2.5">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${urgent ? "bg-warm text-[#282333]" : "bg-brand-soft text-brand-text"}`}>
              <Icon size={17} aria-hidden="true" />
            </span>
            <p className="text-xs font-medium leading-4 text-ink-muted">{label}</p>
          </div>
          <p className="mt-2 font-display text-2xl font-semibold tabular-nums text-ink">{value}</p>
          {detail && <p className="mt-0.5 truncate text-xs text-ink-muted" title={detail}>{detail}</p>}
        </li>
      ))}
    </ul>
  );
}
