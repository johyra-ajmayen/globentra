import { Link } from "react-router";
import { ArrowRight, BellRing, CalendarClock, Check, Compass, Settings, Sparkles, Target } from "lucide-react";
import Badge from "./Badge";
import { flagFor } from "../lib/countries";
import { deadlineInfo } from "../lib/opportunityOptions";
import SaveButton from "./SaveButton";
import { useLanguage } from "../context/LanguageContext";
import { englishTestLabel } from "../lib/englishTests";
import DeadlineTime from "./DeadlineTime";

// "Recommended for you" (feature 1): opportunities that fit the student's study profile, each
// with the reasons it fits (e.g. "Your CGPA 3.4 meets the 3.0 minimum"). Used on the dashboard (compact) and on /recommendations (full).

// Numbers like "6.5" or "3.40" as the reader's digits (Bangla digits in Bangla).
const num = (n, value) => n(Number(value), { maximumFractionDigits: 2 });
// CGPA always with a decimal: "3.0", not "3".
const cgpaNum = (n, value) => n(Number(value), { minimumFractionDigits: 1, maximumFractionDigits: 2 });

function reasonText(reason, { t, n, country }) {
  const v = reason.values || {};
  switch (reason.key) {
    case "english": return t("rec.english", { test: englishTestLabel(t, v.test), score: num(n, v.score), min: num(n, v.min) });
    case "cgpa": return t("rec.cgpa", { cgpa: cgpaNum(n, v.cgpa), min: cgpaNum(n, v.min) });
    case "budget": return t("rec.budget", { cost: n(v.cost) });
    case "background": return t("rec.background", { subject: reason.value });
    case "field": return t("rec.field", { field: reason.value });
    case "degree": return t("rec.degree", { degree: t(`degree.${reason.value}`) });
    case "country": return t("rec.country", { country: country(reason.value) });
    case "funding": return t(`funding.${reason.value}`);
    case "bangladesh": return t("rec.bangladesh");
    default: return "";
  }
}

// How strongly a listing fits, from how many reasons it has.
function matchLevel(item) {
  const count = item.reasons?.length || 0;
  return count >= 5 ? "strong" : count >= 3 ? "good" : "possible";
}
const MATCH_TONE = {
  strong: "bg-brand text-white",
  good: "bg-warm text-[#282333]",
  possible: "bg-surface text-ink border border-line",
};

function WhyList({ item, lang, small = false }) {
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={lang.t("rec.why")}>
      {item.reasons.map((reason) => (
        <li key={reason.key} className={`inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 font-medium text-brand-text ${small ? "text-[11px]" : "text-xs"}`}>
          {!small && <Check size={12} aria-hidden="true" />}
          {reasonText(reason, lang)}
        </li>
      ))}
    </ul>
  );
}

// One match on the full page: a photo header, match strength, deadline, why it fits, actions.
function RecommendationCard({ item }) {
  const lang = useLanguage();
  const { t, country } = lang;
  const level = matchLevel(item);
  const deadline = deadlineInfo(item.deadline, lang, item.deadlineTimeZone);
  return (
    <li className="animate-fade-in group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-brand/10 motion-reduce:transform-none">
      <div className="relative h-28 bg-linear-to-br from-brand-soft to-lavender/40">
        {item.image && <img src={item.image} alt="" loading="lazy" className="h-full w-full object-cover" />}
        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/55 to-transparent" />
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-0.5 text-xs font-bold shadow ${MATCH_TONE[level]}`}>{t(`rec.match.${level}`)}</span>
        <span className="absolute bottom-2 left-3 flex items-center gap-1.5 text-xs font-semibold text-white">
          <span aria-hidden="true">{flagFor(item.country)}</span> {country(item.country)}
          {item.type && <> · {t(`type.${item.type}`)}</>}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Link to={`/opportunities/${item._id}`} className="font-semibold leading-snug text-ink hover:text-brand-text hover:underline">{item.title}</Link>
            <p className="mt-0.5 text-xs text-ink-muted">{item.organization}</p>
          </div>
          <SaveButton opportunityId={item._id} title={item.title} />
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          {(deadline.tone !== "muted" || !item.deadline) && <Badge tone={deadline.tone} title={deadline.title}>{deadline.label}</Badge>}
          {item.fundingType && item.fundingType !== "not-applicable" && <Badge tone="muted">{t(`funding.${item.fundingType}`)}</Badge>}
          {item.deadline && (
            <span className="inline-flex items-center gap-1"><CalendarClock size={12} aria-hidden="true" /> <DeadlineTime value={item.deadline} timeZone={item.deadlineTimeZone} labelKey="country.deadline" /></span>
          )}
        </p>
        <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-ink-muted">{t("rec.why")}</p>
        <WhyList item={item} lang={lang} />
        <Link to={`/opportunities/${item._id}`} className="mt-auto inline-flex items-center gap-1 self-start pt-4 text-sm font-semibold text-brand-text hover:underline">
          {t("rec.view")} <ArrowRight size={14} aria-hidden="true" /><span className="sr-only">: {item.title}</span>
        </Link>
      </div>
    </li>
  );
}

export default function RecommendationList({ items, compact = false }) {
  const lang = useLanguage();
  const { t, country } = lang;
  if (!compact) {
    return <ul className="grid gap-5 md:grid-cols-2">{items.map((item) => <RecommendationCard key={item._id} item={item} />)}</ul>;
  }
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => (
        <li key={item._id} className="py-3 first:pt-0 last:pb-0">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
              <Target size={17} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2">
                <Link to={`/opportunities/${item._id}`} className="font-semibold text-ink hover:text-brand-text hover:underline">{item.title}</Link>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${MATCH_TONE[matchLevel(item)]}`}>{t(`rec.match.${matchLevel(item)}`)}</span>
              </p>
              <p className="mt-0.5 text-xs text-ink-muted">
                {item.organization} · {country(item.country)}
                {item.deadline && (
                  <span className="ml-1 inline-flex items-center gap-1"><CalendarClock size={12} aria-hidden="true" /> <DeadlineTime value={item.deadline} timeZone={item.deadlineTimeZone} labelKey="country.deadline" /></span>
                )}
              </p>
              <WhyList item={item} lang={lang} small />
            </div>
            <SaveButton opportunityId={item._id} title={item.title} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// What to show when there is nothing to list (no profile yet, or nothing fits). `full` (the
// Recommendations page) adds what to try next.
export function RecommendationEmpty({ profileSet, full = false }) {
  const { t } = useLanguage();
  if (!full) {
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
  const tries = profileSet
    ? [
      { to: "/settings#study-profile", icon: Settings, label: t("rec.tryProfile") },
      { to: "/opportunities", icon: Compass, label: t("rec.tryExplore") },
      { to: "/alerts", icon: BellRing, label: t("rec.tryAlert") },
    ]
    : [
      { to: "/settings#study-profile", icon: Sparkles, label: t("rec.setProfile") },
      { to: "/opportunities", icon: Compass, label: t("rec.tryExplore") },
    ];
  return (
    <div className="animate-fade-in rounded-2xl border border-line bg-surface p-6 text-center sm:p-10">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
        <Sparkles size={26} aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-xl font-semibold text-ink">{profileSet ? t("rec.noneTitle") : t("rec.noProfileTitle")}</h2>
      <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-ink-muted">{profileSet ? t("rec.noneText") : t("rec.noProfile")}</p>
      <ul className="mt-6 flex flex-wrap justify-center gap-2">
        {tries.map(({ to, icon: Icon, label }, i) => (
          <li key={to}>
            <Link to={to} className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${i === 0 ? "bg-brand text-white hover:bg-brand-hover" : "border border-line text-ink hover:border-brand-text hover:text-brand-text"}`}>
              <Icon size={15} aria-hidden="true" /> {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
