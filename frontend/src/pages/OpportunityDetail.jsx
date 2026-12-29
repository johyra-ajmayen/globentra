import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ArrowRight, Calculator, ExternalLink, CalendarClock, ShieldCheck, ShieldAlert, MapPin, PackageCheck } from "lucide-react";
import { api } from "../lib/api";
import Badge from "../components/Badge";
import SaveButton from "../components/SaveButton";
import TrackApplicationButton from "../components/TrackApplicationButton";
import AppliedPrompt from "../components/AppliedPrompt";
import { rememberApplyClick } from "../lib/applyClick";
import { applyHref } from "../lib/demoPortals";
import AddToCalendarButton from "../components/AddToCalendarButton";
import { usePageTitle } from "../lib/usePageTitle";
import OpportunityVisual from "../components/OpportunityVisual";
import OpportunityCard from "../components/OpportunityCard";
import EmptyStateArt from "../assets/illustrations/EmptyStateArt";
import { deadlineInfo, isClosed } from "../lib/opportunityOptions";
import { useLanguage } from "../context/LanguageContext";
import { setDescription, setStructuredData, shortText } from "../lib/pageMeta";
import { translateTitle } from "../i18n/translate";
import DeadlineTime from "../components/DeadlineTime";

// One section of the page. It shows only when it has something to show:
// give it "text" (plain paragraph text) or "children" (a list, for example).
function Block({ title, text, children }) {
  if (!text && !children) return null;
  return (
    <section>
      <h2 className="font-sans text-lg font-semibold text-ink">{title}</h2>
      {/* whitespace-pre-line keeps the line breaks the admin typed */}
      {text && <p className="mt-2 whitespace-pre-line leading-7 text-ink-muted">{text}</p>}
      {children}
    </section>
  );
}

// One row in the "Key facts" box
function Fact({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2.5 text-sm">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right font-medium text-ink">{children}</dd>
    </div>
  );
}

export default function OpportunityDetail() {
  const { id } = useParams(); // the id from the address
  const lang = useLanguage();
  const { t, n, country, date } = lang;

  // The answer remembers which id it belongs to, so "loading" needs no manual switch
  const [result, setResult] = useState({ id: null, item: null, error: "" });
  const loading = result.id !== id;

  useEffect(() => {
    let ignore = false;
    api(`/opportunities/${id}`)
      .then((data) => { if (!ignore) setResult({ id, item: data.opportunity, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ id, item: null, error: err.message }); });
    return () => { ignore = true; };
  }, [id]);

  // Related opportunities: the same type, published only, current item removed.
  // It uses the existing public list endpoint, so no new API is needed.
  const [related, setRelated] = useState([]);
  useEffect(() => {
    const item = result.item;
    if (!item) return;
    let ignore = false;
    api(`/opportunities?type=${encodeURIComponent(item.type)}&page=1`)
      .then((data) => {
        if (ignore) return;
        setRelated((data.opportunities || []).filter((x) => x._id !== item._id).slice(0, 3));
      })
      .catch(() => { if (!ignore) setRelated([]); });
    return () => { ignore = true; };
  }, [result.item]);

  // Browser-tab title: the opportunity's own name once it has loaded.
  usePageTitle(loading ? null : result.item?.title || t("detail.notFoundTab"));

  // For search engines (Module 27): this opportunity's own description, and its place in the
  // site ("breadcrumbs": Home › Explore opportunities › this one). Removed when leaving the page.
  useEffect(() => {
    const item = result.item;
    if (!item) return;
    const where = [item.organization, country(item.country)].filter(Boolean).join(", ");
    setDescription(shortText(item.description || `${item.title}${where ? ` — ${where}` : ""}`));
    const origin = window.location.origin;
    setStructuredData("ld-breadcrumbs", {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "GLOBENTRA", item: `${origin}/` },
        { "@type": "ListItem", position: 2, name: translateTitle(lang.lang, "Explore opportunities"), item: `${origin}/opportunities` },
        { "@type": "ListItem", position: 3, name: item.title, item: `${origin}/opportunities/${item._id}` },
      ],
    });
    return () => setStructuredData("ld-breadcrumbs", null);
  }, [result.item, lang.lang, country]);

  // The sticky mobile bar would otherwise cover the footer at the end of the page.
  // Hiding it while the footer is on screen keeps the small print readable.
  const [atFooter, setAtFooter] = useState(false);
  // "Did you apply?" after the Apply link is clicked; trackKey refreshes the Track button after "Yes".
  const [applyClicks, setApplyClicks] = useState(0);
  const [trackKey, setTrackKey] = useState(0);
  useEffect(() => {
    const footer = document.querySelector("footer");
    if (!footer || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setAtFooter(entry.isIntersecting));
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  const backLink = (
    <Link to="/opportunities" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-brand-text">
      <ArrowLeft size={15} aria-hidden="true" /> {t("detail.back")}
    </Link>
  );
  // Loading: grey placeholder blocks
  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-8">
        {backLink}
        <div className="mt-4 aspect-[16/9] animate-pulse rounded-2xl bg-line sm:aspect-[21/9]" />
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <div className="h-9 w-3/4 animate-pulse rounded bg-line" />
            <div className="h-40 animate-pulse rounded-xl bg-line" />
          </div>
          <div className="h-64 animate-pulse rounded-xl bg-line" />
        </div>
      </div>
    );
  }

  // Not found, or the server could not be reached
  if (result.error || !result.item) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <EmptyStateArt className="mx-auto h-32 w-48" />
        <h1 className="mt-4 text-2xl font-semibold text-ink">{t("detail.notFoundTitle")}</h1>
        <p role="alert" className="mt-2 text-sm text-ink-muted">
          {result.error || t("detail.notFoundText")}
        </p>
        <Link to="/opportunities" className="mt-5 inline-block rounded-full bg-brand px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
          {t("common.browse")}
        </Link>
      </div>
    );
  }

  const o = result.item;
  const deadline = deadlineInfo(o.deadline, lang, o.deadlineTimeZone);
  const bd = o.bangladeshEligibility?.status || "needs-verification";
  const bdTone = { confirmed: "brand", "not-eligible": "danger", "needs-verification": "warm" }[bd];

  // A yearly cost in the listing's own currency, e.g. "11,904 EUR" (0 -> "No tuition").
  const money = (amount, currency, zeroText) =>
    amount == null ? "" : amount === 0 && zeroText ? zeroText : `${n(amount)} ${currency || ""}`.trim();

  // The Key facts rows. A row with no value is removed, so nothing empty is ever shown.
  const facts = [
    [t("detail.country"), country(o.country)],
    [t("detail.location"), o.location],
    [t("detail.offeredBy"), o.organization],
    [t("detail.degrees"), (o.degreeLevels || []).map((d) => t(`degree.${d}`)).join(", ")],
    [t("detail.subjects"), (o.subjects || []).join(", ")],
    [t("detail.funding"), o.fundingType !== "not-applicable" ? t(`funding.${o.fundingType}`) : ""],
    [t("detail.ielts"), o.ieltsMin != null ? n(o.ieltsMin) : ""],
    [t("detail.toefl"), o.toeflMin != null ? n(o.toeflMin) : ""],
    [t("detail.duolingo"), o.duolingoMin != null ? n(o.duolingoMin) : ""],
    [t("detail.cgpa"), o.cgpaMin != null ? t("detail.cgpaValue", { min: n(o.cgpaMin), scale: n(o.cgpaScale || 4) }) : ""],
    [t("detail.tuitionYear"), money(o.tuitionPerYear, o.costCurrency, t("detail.noTuition"))],
    [t("detail.livingYear"), money(o.livingCostPerYear, o.costCurrency)],
  ].filter(([, value]) => value !== "" && value != null);

  return (
    <div className="mx-auto max-w-6xl px-6 py-8 pb-28 lg:pb-10">
      {backLink}

      {/* COVER with the type and country on top */}
      <OpportunityVisual item={o} priority className="mt-4 aspect-[16/9] rounded-2xl sm:aspect-[21/9]">
        <div className="absolute bottom-3 left-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold uppercase tracking-wide text-brand-text shadow-sm">
            {t(`type.${o.type}`)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-surface px-3 py-1 text-xs font-medium text-ink shadow-sm">
            <MapPin size={12} aria-hidden="true" /> {country(o.country)}
          </span>
          {isClosed(o.deadline) && (
            <span className="rounded-full bg-danger-bg px-3 py-1 text-xs font-semibold text-danger-text shadow-sm">
              {t("detail.passed")}
            </span>
          )}
        </div>
        {o.verified && (
          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-surface/95 px-3 py-1 text-xs font-semibold text-brand-text shadow-sm backdrop-blur-sm">
            <ShieldCheck size={13} aria-hidden="true" /> {t("card.verified")}
          </span>
        )}
      </OpportunityVisual>

      <div className="mt-6 grid gap-8 lg:grid-cols-3">

        {/* MAIN COLUMN */}
        <div className="space-y-6 lg:col-span-2">
          <div>
            <h1 className="text-3xl font-semibold leading-tight text-ink md:text-4xl">{o.title}</h1>
            {o.organization && <p className="mt-1 text-lg text-ink-muted">{o.organization}</p>}
          </div>

          <Block title={t("detail.about")} text={o.description} />
          <Block title={t("detail.aboutOrg")} text={o.aboutOrganization} />
          <Block title={t("detail.eligibility")} text={o.eligibility} />
          <Block title={t("detail.academic")} text={o.academicRequirements} />
          <Block title={t("detail.english")} text={o.englishRequirements} />
          <Block title={t("detail.funding")} text={o.fundingDetails} />
          <Block title={t("detail.tuition")} text={o.tuitionInfo} />

          {o.requiredDocuments?.length > 0 && (
            <Block title={t("detail.documents")}>
              <ul className="mt-2 list-disc space-y-1 pl-5 leading-7 text-ink-muted">
                {o.requiredDocuments.map((d) => <li key={d}>{d}</li>)}
              </ul>
            </Block>
          )}

          <Block title={t("detail.howToApply")} text={o.applicationProcess} />

          {o.importantDates?.length > 0 && (
            <Block title={t("detail.dates")}>
              <ul className="mt-2 space-y-2">
                {o.importantDates.map((d) => (
                  <li key={`${d.label}-${d.date}`} className="flex gap-3 text-sm">
                    <span className="w-24 shrink-0 font-medium text-ink">{date(d.date)}</span>
                    <span className="text-ink-muted">{d.label}</span>
                  </li>
                ))}
              </ul>
            </Block>
          )}

          {o.sourceLinks?.length > 0 && (
            <Block title={t("detail.sources")}>
              <ul className="mt-2 space-y-1 text-sm">
                {o.sourceLinks.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-text hover:underline">
                      {s.label || s.url} <ExternalLink size={12} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </Block>
          )}
        </div>

        {/* SIDE COLUMN: facts, eligibility for Bangladesh, verification, and the main action */}
        <aside className="h-fit space-y-4 lg:sticky lg:top-20">

          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-sans text-sm font-semibold uppercase tracking-wide text-ink-muted">{t("detail.keyFacts")}</h2>
            <dl className="mt-2 divide-y divide-line">
              {facts.map(([label, value]) => <Fact key={label} label={label}>{value}</Fact>)}
              <Fact label={t("detail.deadline")}>
                <span className="inline-flex flex-col items-end gap-1">
                  {o.deadline && <span><DeadlineTime value={o.deadline} timeZone={o.deadlineTimeZone} /></span>}
                  <Badge tone={deadline.tone} title={deadline.title}>
                    <CalendarClock size={13} aria-hidden="true" /> {deadline.label}
                  </Badge>
                </span>
              </Fact>
            </dl>
            {/* Cost planner (Phase 5): the whole cost in taka, starting from this listing's figures. */}
            <Link to={`/cost-planner?opportunity=${o._id}`} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text hover:underline">
              <Calculator size={15} aria-hidden="true" /> {t("detail.planCost")}
            </Link>

            {o.deadline && !isClosed(o.deadline) && (
              <div className="mt-3">
                <AddToCalendarButton
                  title={o.title}
                  deadline={o.deadline}
                  timeZone={o.deadlineTimeZone}
                  url={o.officialLink}
                  uid={`opportunity-${o._id}`}
                  details={o.organization ? `${o.organization} · ${o.country}` : o.country}
                  label={t("detail.addCalendar")}
                />
              </div>
            )}

            {isClosed(o.deadline) && (
              <p className="mt-3 rounded-lg bg-page px-3 py-2 text-xs leading-5 text-ink-muted">
                {t("detail.passedNote")}
              </p>
            )}

            {/* The one primary action, and a clear note that the user is leaving GLOBENTRA */}
            <a
              href={applyHref(o)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => { rememberApplyClick(o._id); setApplyClicks((n) => n + 1); }}
              className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              {t("detail.apply")} <ExternalLink size={15} aria-hidden="true" />
            </a>
            <p className="mt-2 text-center text-xs text-ink-muted">
              {t("detail.leaving")}
            </p>
            <div className="mt-3 space-y-2">
              <SaveButton opportunityId={o._id} title={o.title} variant="button" />
              <TrackApplicationButton key={trackKey} opportunityId={o._id} />
            </div>
            {/* Paid help from the GLOBENTRA team: the Pricing page's packages, linked to this opportunity. */}
            {!isClosed(o.deadline) && (
              <Link to={`/pricing?opportunity=${o._id}#packages`} className="mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-brand-text hover:underline">
                <PackageCheck size={15} aria-hidden="true" /> {t("detail.getHelp")}
              </Link>
            )}
          </div>

          {/* Can Bangladeshi applicants apply? We say exactly what we know. */}
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-sans text-sm font-semibold uppercase tracking-wide text-ink-muted">{t("detail.bdTitle")}</h2>
            <div className="mt-2"><Badge tone={bdTone}>{t(`bd.${bd}`)}</Badge></div>
            {o.bangladeshEligibility?.note && (
              <p className="mt-2 text-sm leading-6 text-ink-muted">{o.bangladeshEligibility.note}</p>
            )}
          </div>

          {/* Verification */}
          <div className="flex gap-3 rounded-2xl border border-line bg-surface p-4 text-xs leading-5 text-ink-muted">
            {o.verified ? (
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
            ) : (
              <ShieldAlert size={18} className="mt-0.5 shrink-0 text-ink-muted" aria-hidden="true" />
            )}
            <p>
              {o.verified && o.lastVerifiedAt
                ? t("detail.verifiedOn", { date: date(o.lastVerifiedAt) })
                : t("detail.notVerified")}
              {t("detail.alwaysConfirm")}
            </p>
          </div>
        </aside>
      </div>

      {/* Related opportunities (same type, real published records only) */}
      {related.length > 0 && (
        <section className="mt-10 border-t border-line pt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("detail.keepExploring")}</p>
              <h2 className="mt-1 text-2xl font-semibold text-ink">{t("detail.related")}</h2>
            </div>
            <Link
              to={`/opportunities?type=${encodeURIComponent(o.type)}`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text hover:underline"
            >
              {t("detail.allOfType", { type: t(`type.${o.type}`).toLowerCase() })}
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => <OpportunityCard key={item._id} item={item} />)}
          </div>
        </section>
      )}

      <AppliedPrompt key={applyClicks} opportunity={o} show={applyClicks > 0} onTracked={() => setTrackKey((k) => k + 1)} />

      {/* Mobile apply bar: keeps the main action reachable without scrolling back up.
          Hidden on large screens, where the sidebar action is always visible. */}
      <div className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur transition-transform duration-200 lg:hidden ${atFooter ? "translate-y-full" : ""}`}>
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] text-ink-muted">{deadline.label}</p>
            <p className="truncate text-sm font-semibold text-ink">{o.title}</p>
          </div>
          <a
            href={applyHref(o)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => { rememberApplyClick(o._id); setApplyClicks((n) => n + 1); }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover"
          >
            {t("detail.applyShort")} <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}