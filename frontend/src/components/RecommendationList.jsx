import { Link } from "react-router";
import { CalendarClock, Sparkles, Target } from "lucide-react";
import SaveButton from "./SaveButton";
import { useLanguage } from "../context/LanguageContext";

// "Recommended for you" (feature 1): opportunities that fit the student's study profile, each
// with the reasons it fits. Used on the dashboard (compact) and on /recommendations (full).

function reasonText(reason, { t, country }) {
  switch (reason.key) {
    case "field": return t("rec.field", { field: reason.value });
    case "degree": return t("rec.degree", { degree: t(`degree.${reason.value}`) });
    case "country": return t("rec.country", { country: country(reason.value) });
    case "funding": return t(`funding.${reason.value}`);
    case "ielts": return t("rec.ielts", { score: reason.value });
    case "bangladesh": return t("rec.bangladesh");
    default: return "";
  }
}

export default function RecommendationList({ items, compact = false }) {
  const lang = useLanguage();
  const { t, date, country } = lang;
  return (
    <ul className={compact ? "divide-y divide-line" : "grid gap-4 md:grid-cols-2"}>
      {items.map((item) => (
        <li key={item._id} className={compact ? "py-3 first:pt-0 last:pb-0" : "rounded-2xl border border-line bg-surface p-5"}>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
              <Target size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <Link to={`/opportunities/${item._id}`} className="font-semibold text-ink hover:text-brand-text hover:underline">{item.title}</Link>
              <p className="mt-0.5 text-xs text-ink-muted">
                {item.organization} · {country(item.country)}
                {item.deadline && (
                  <span className="ml-1 inline-flex items-center gap-1"><CalendarClock size={12} aria-hidden="true" /> {t("country.deadline", { date: date(item.deadline) })}</span>
                )}
              </p>
              <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t("rec.why")}>
                {item.reasons.map((reason) => (
                  <li key={reason.key} className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand-text">
                    {reasonText(reason, lang)}
                  </li>
                ))}
              </ul>
            </div>
            <SaveButton opportunityId={item._id} title={item.title} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// What to show when there is nothing to list (no profile yet, or nothing fits).
export function RecommendationEmpty({ profileSet }) {
  const { t } = useLanguage();
  return (
    <div className="rounded-xl border border-dashed border-line bg-page p-5 text-center text-sm text-ink-muted">
      <Sparkles size={22} className="mx-auto mb-2 text-brand-text" aria-hidden="true" />
      {profileSet ? t("rec.noneFit") : t("rec.noProfile")}{" "}
      <Link to="/settings#study-profile" className="font-semibold text-brand-text hover:underline">
        {profileSet ? t("rec.editProfile") : t("rec.setProfile")}
      </Link>
    </div>
  );
}
