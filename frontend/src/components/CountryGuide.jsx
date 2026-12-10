import { Link } from "react-router";
import { BadgeCheck, Calculator, CalendarRange, ExternalLink, FileCheck2, Languages, ListOrdered, Mic, Wallet } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

// A published country guide (Phase 1, task 8), written by GLOBENTRA's team in English and
// Bangla. In Bangla, any part not yet translated is shown in English, with a note.

const filled = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(v && v.trim()));

// The text of one part in the reader's language, or English as a fallback.
function partFor(guide, lang, part) {
  const own = guide[lang]?.[part];
  if (filled(own)) return { value: own, fallback: false };
  const english = guide.en?.[part];
  return filled(english) ? { value: english, fallback: lang !== "en" } : null;
}

function Section({ id, icon: Icon, title, fallback, children }) {
  const { t } = useLanguage();
  return (
    <section aria-labelledby={id} className="rounded-2xl border border-line bg-surface p-5">
      <h3 id={id} className="flex items-center gap-2 font-sans text-base font-semibold text-ink">
        <Icon size={18} className="text-brand-text" aria-hidden="true" /> {title}
      </h3>
      {fallback && <p className="mt-1 text-xs text-ink-muted">{t("guide.inEnglish")}</p>}
      <div className="mt-3 text-sm leading-relaxed text-ink" lang={fallback ? "en" : undefined}>{children}</div>
    </section>
  );
}

export default function CountryGuide({ guide }) {
  const { t, n, lang, date } = useLanguage();
  const part = (name) => partFor(guide, lang, name);
  const summary = part("summary");
  const costs = part("costs");
  const english = part("englishTests");
  const visa = part("visaSteps");
  const timeline = part("timeline");
  const paperwork = part("paperwork");

  const money = (value) => (value == null ? null : n(value, { style: "currency", currency: guide.costCurrency || "USD", maximumFractionDigits: 0 }));
  const taka = (value) => (value == null ? null : t("guide.approxBdt", { amount: n(value) }));
  const tuition = guide.tuitionFrom != null || guide.tuitionTo != null
    ? [money(guide.tuitionFrom), money(guide.tuitionTo)].filter(Boolean).join(" – ")
    : null;
  const tuitionBdt = [guide.bdt?.tuitionFrom, guide.bdt?.tuitionTo].filter((v) => v != null);

  return (
    <section aria-labelledby="study-guide" className="space-y-5">
      <div>
        <h2 id="study-guide" className="text-2xl font-semibold text-ink">{t("guide.title")}</h2>
        {summary && <p className="mt-2 max-w-3xl text-ink-muted" lang={summary.fallback ? "en" : undefined}>{summary.value}</p>}
        {guide.checkedAt && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-brand-text">
            <BadgeCheck size={14} aria-hidden="true" /> {t("guide.checked", { date: date(guide.checkedAt) })}
          </p>
        )}
      </div>

      {(tuition || guide.livingPerYear != null) && (
        <dl className="grid gap-4 sm:grid-cols-2">
          {tuition && (
            <div className="rounded-2xl border border-line bg-surface p-5">
              <dt className="text-sm text-ink-muted">{t("guide.tuition")}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">{tuition}</dd>
              {tuitionBdt.length > 0 && <dd className="mt-1 text-xs text-ink-muted">{t("guide.approxBdt", { amount: tuitionBdt.map((v) => n(v)).join(" – ") })}</dd>}
            </div>
          )}
          {guide.livingPerYear != null && (
            <div className="rounded-2xl border border-line bg-surface p-5">
              <dt className="text-sm text-ink-muted">{t("guide.living")}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-ink">{money(guide.livingPerYear)}</dd>
              {guide.bdt?.livingPerYear != null && <dd className="mt-1 text-xs text-ink-muted">{taka(guide.bdt.livingPerYear)}</dd>}
            </div>
          )}
        </dl>
      )}
      {(tuition || guide.livingPerYear != null || guide.oneTimeCosts?.length > 0) && (
        <Link to={`/cost-planner?country=${encodeURIComponent(guide.country)}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text hover:underline">
          <Calculator size={15} aria-hidden="true" /> {t("guide.planCost")}
        </Link>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {costs && <Section id="guide-costs" icon={Wallet} title={t("guide.costs")} fallback={costs.fallback}><p>{costs.value}</p></Section>}
        {english && <Section id="guide-english" icon={Languages} title={t("guide.english")} fallback={english.fallback}><p>{english.value}</p></Section>}
        {visa && (
          <Section id="guide-visa" icon={ListOrdered} title={t("guide.visa")} fallback={visa.fallback}>
            <ol className="list-decimal space-y-1.5 pl-5">{visa.value.map((step, i) => <li key={i}>{step}</li>)}</ol>
            <Link to={`/interview-practice?country=${encodeURIComponent(guide.country)}`} className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand-text hover:underline">
              <Mic size={15} aria-hidden="true" /> {t("guide.practiseInterview")}
            </Link>
          </Section>
        )}
        {timeline && (
          <Section id="guide-timeline" icon={CalendarRange} title={t("guide.timeline")} fallback={timeline.fallback}>
            <ul className="space-y-1.5">{timeline.value.map((step, i) => <li key={i} className="border-l-2 border-brand/40 pl-3">{step}</li>)}</ul>
          </Section>
        )}
        {paperwork && (
          <Section id="guide-paperwork" icon={FileCheck2} title={t("guide.paperwork")} fallback={paperwork.fallback}>
            <ul className="list-disc space-y-1.5 pl-5">{paperwork.value.map((item, i) => <li key={i}>{item}</li>)}</ul>
          </Section>
        )}
      </div>

      <div className="rounded-2xl bg-page p-5 text-sm">
        <p className="text-ink-muted">{t("guide.disclaimer")}</p>
        {guide.sources?.length > 0 && (
          <>
            <h3 className="mt-3 font-semibold text-ink">{t("guide.sources")}</h3>
            <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
              {guide.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-text hover:underline">
                    {s.label} <ExternalLink size={12} aria-hidden="true" /><span className="sr-only"> {t("common.newTab")}</span>
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
