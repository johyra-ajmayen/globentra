import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { ArrowLeft, ArrowRight, CheckCircle2, LayoutGrid, Loader2, MapPin, Send } from "lucide-react";
import { api } from "../lib/api";
import { countryPhoto } from "../lib/placePhotos";
import { flagFor } from "../lib/countries";
import { typeVisuals } from "../lib/opportunityVisuals";
import { SERVICES, localOption } from "../lib/services";
import { usePageTitle } from "../lib/usePageTitle";
import { useLanguage } from "../context/LanguageContext";
import CountryGuide from "../components/CountryGuide";
import OpportunityCard from "../components/OpportunityCard";
import OptionCard from "../components/services/OptionCard";
import KindChip from "../components/KindChip";

// A country page (/destinations/Germany): EVERYTHING GLOBENTRA has in one country, opened from the
// homepage countries. Study and research openings (scholarships, universities, fellowships,
// exchanges, courses, events) as the same cards as everywhere else, and the help we offer there
// (medical, travel, jobs, academic, relocation options with estimated costs). One tap on a kind
// shows only that kind (?kind=scholarship, so a link can open it). Then the team's published
// study guide for the country, if there is one, and real counts from published data only.

const TYPE_ORDER = ["scholarship", "university", "fellowship", "exchange", "course", "event", "destination"];
const SERVICE_KINDS = SERVICES.map((s) => s.kind);
const serviceIcon = Object.fromEntries(SERVICES.map((s) => [s.kind, s.icon]));

function Stat({ value, label, to }) {
  const { n } = useLanguage();
  const inner = (
    <>
      <span className="block text-3xl font-semibold tabular-nums text-ink">{n(value)}</span>
      <span className="mt-1 block text-sm text-ink-muted">{label}</span>
    </>
  );
  return to ? (
    <Link to={to} className="block h-full rounded-2xl border border-line bg-surface p-5 transition hover:border-brand-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-text">{inner}</Link>
  ) : (
    <div className="h-full rounded-2xl border border-line bg-surface p-5">{inner}</div>
  );
}

export default function CountryPage() {
  const { country: param } = useParams();
  const { t, n, lang, country: countryName } = useLanguage();
  const [params, setParams] = useSearchParams();
  const [info, setInfo] = useState({ key: null, overview: null, guide: null, counts: {}, options: [], optionsError: false });

  // Everything about the country at once. Each part may fail or be empty on its own: the page shows
  // whatever is there (a country with only service options has no overview, and that is fine).
  useEffect(() => {
    let ignore = false;
    const place = encodeURIComponent(param);
    Promise.all([
      api(`/opportunities/countries/${place}`).catch(() => null),
      api(`/country-guides/${place}`).then((d) => d.guide, () => null),
      api("/opportunities/filters").catch(() => null),
      api(`/services/options?country=${place}`).then((d) => ({ list: d.options || [] }), () => ({ list: [], error: true })),
    ]).then(([overview, guide, filters, options]) => {
      if (ignore) return;
      const row = (filters?.destinations || []).find((d) => d.country.toLowerCase() === param.toLowerCase());
      setInfo({ key: param, overview, guide, counts: row?.types || {}, options: options.list, optionsError: Boolean(options.error) });
    });
    return () => { ignore = true; };
  }, [param]);

  const loading = info.key !== param;
  const { overview, guide, counts, options } = info;
  const name = overview?.country || options[0]?.country || guide?.country || param;
  const label = countryName(name);
  const photo = countryPhoto(name);

  // The kinds this country has, with counts: study and research first, then the services.
  const serviceCounts = useMemo(() => {
    const c = {};
    for (const o of options) c[o.service] = (c[o.service] || 0) + 1;
    return c;
  }, [options]);
  // From the per-type counts; if those could not load, the country summary still has the total.
  const oppTotal = Object.values(counts).reduce((a, b) => a + b, 0) || overview?.total || 0;
  const kinds = [
    ...TYPE_ORDER.filter((k) => counts[k] > 0).map((k) => ({ kind: k, count: counts[k] })),
    ...SERVICE_KINDS.filter((k) => serviceCounts[k] > 0).map((k) => ({ kind: k, count: serviceCounts[k] })),
  ];
  const wantedKind = params.get("kind") || "all";
  const kind = kinds.some((k) => k.kind === wantedKind) ? wantedKind : "all";
  const isService = SERVICE_KINDS.includes(kind);
  const pick = (next) => setParams((p) => {
    const q = new URLSearchParams(p);
    if (next === "all") q.delete("kind"); else q.set("kind", next);
    return q;
  }, { replace: true, preventScrollReset: true });
  const kindLabel = (k) => (SERVICE_KINDS.includes(k) ? t(`dest.svc.${k}`) : t(`types.${k}`));
  const kindIcon = (k) => serviceIcon[k] || typeVisuals[k]?.icon || MapPin;

  const showStudy = !loading && oppTotal > 0 && !isService;
  const showHelp = !loading && options.length > 0 && (kind === "all" || isService);
  const shownOptions = (isService ? options.filter((o) => o.service === kind) : options).map((o) => localOption(o, lang));
  const nothing = !loading && oppTotal === 0 && options.length === 0 && !overview;

  usePageTitle(loading ? null : label);
  const explore = (extra = {}) => `/opportunities?${new URLSearchParams({ country: name, ...extra })}`;

  return (
    <div>
      <section className="relative overflow-hidden border-b border-line bg-surface">
        {photo && (
          <>
            <img src={photo.src} alt="" width={1920} height={1080} className="absolute inset-0 h-full w-full object-cover" />
            <div aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-black/80 via-black/55 to-black/25" />
          </>
        )}
        <div className={`relative mx-auto max-w-6xl px-4 py-12 sm:px-6 md:py-20 ${photo ? "text-white" : "text-ink"}`}>
          <Link to="/#destinations" className={`inline-flex min-h-10 items-center gap-1.5 rounded-full text-sm font-medium hover:underline ${photo ? "text-white/90" : "text-brand-text"}`}>
            <ArrowLeft size={15} aria-hidden="true" /> {t("country.backHome")}
          </Link>
          <p className={`mt-4 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-widest ${photo ? "text-warm" : "text-brand-text"}`}>
            <MapPin size={15} aria-hidden="true" /> {t("country.eyebrow")}
          </p>
          <h1 className="mt-2 flex flex-wrap items-center gap-3 text-4xl font-semibold md:text-5xl">
            <span aria-hidden="true" className="text-4xl leading-none md:text-5xl">{flagFor(name)}</span>
            <span className="min-w-0 break-words">{label}</span>
          </h1>
          <p className={`mt-3 max-w-2xl text-base leading-7 md:text-lg ${photo ? "text-white/90" : "text-ink-muted"}`}>
            {t("country.lead", { country: label })}
          </p>
          {!loading && (oppTotal > 0 || options.length > 0) && (
            <p className={`mt-4 flex flex-wrap gap-2 text-sm font-semibold ${photo ? "text-white" : "text-ink"}`}>
              {oppTotal > 0 && <span className="rounded-full bg-black/25 px-3 py-1 backdrop-blur-sm">{t("country.countStudy", { count: n(oppTotal) })}</span>}
              {options.length > 0 && <span className="rounded-full bg-black/25 px-3 py-1 backdrop-blur-sm">{t("country.countHelp", { count: n(options.length) })}</span>}
            </p>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 md:py-10">
        {loading && (
          <div aria-busy="true" className="space-y-4">
            <div className="h-11 w-2/3 animate-pulse rounded-full bg-line" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-line" />)}
            </div>
          </div>
        )}

        {/* One tap shows one kind. Scrolls sideways on phones. */}
        {!loading && kinds.length > 1 && (
          <div role="group" aria-label={t("country.filterLabel")} className="-mx-4 overflow-x-auto px-4 pb-1 pr-12 [mask-image:linear-gradient(to_right,#000_85%,transparent)] sm:-mx-6 sm:px-6 md:mx-0 md:overflow-visible md:px-0 md:pr-0 md:[mask-image:none]">
            <div className="flex w-max gap-2 md:w-auto md:flex-wrap">
              <KindChip active={kind === "all"} onClick={() => pick("all")} icon={LayoutGrid} label={t("dest.allKinds")} count={n(oppTotal + options.length)} />
              {kinds.map((k) => (
                <KindChip key={k.kind} active={kind === k.kind} onClick={() => pick(k.kind)} icon={kindIcon(k.kind)} label={kindLabel(k.kind)} count={n(k.count)} />
              ))}
            </div>
          </div>
        )}

        {showStudy && (
          <StudyList key={`${name}|${kind}`} country={name} type={kind === "all" ? "" : kind}
            title={kind === "all" ? t("country.studyTitle", { country: label }) : t("dest.allOfKind", { kind: kindLabel(kind) })}
            exploreTo={explore(kind === "all" ? {} : { type: kind })} />
        )}

        {showHelp && (
          <section aria-labelledby="country-help" className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="country-help" className="text-2xl font-semibold text-ink">
                  {isService ? `${kindLabel(kind)} · ${label}` : t("country.helpTitle", { country: label })}
                </h2>
                <p className="mt-1 text-sm text-ink-muted">{t("country.helpIntro")}</p>
              </div>
            </div>
            <ul className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shownOptions.map((o) => (
                <OptionCard key={o._id} option={o} showService={!isService}
                  askTo={`/services/${o.service}?${new URLSearchParams({ country: o.country, option: o._id })}#ask`} />
              ))}
            </ul>
          </section>
        )}

        {nothing && (
          <div role="status" className="rounded-2xl border border-line bg-surface p-8 text-center">
            <p className="font-semibold text-ink">{t("country.nothingYet", { country: label })}</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">{t("country.nothingYetText")}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <Link to="/services" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">
                <Send size={15} aria-hidden="true" /> {t("country.askFree")}
              </Link>
              <Link to="/#destinations" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-5 text-sm font-semibold text-ink hover:border-brand-text">
                {t("country.otherCountries")}
              </Link>
            </div>
          </div>
        )}

        {!loading && guide && kind === "all" && (
          <div className="mt-12">
            <CountryGuide guide={guide} />
          </div>
        )}

        {!loading && overview && !isService && kind === "all" && (
          <section aria-labelledby="country-glance" className="mt-12">
            <h2 id="country-glance" className="text-xl font-semibold text-ink">{t("country.atAGlance")}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat value={overview.open} label={t("country.openNow")} to={explore()} />
              <Stat value={overview.fullyFunded} label={t("country.fullyFunded")} to={explore({ funding: "fully-funded" })} />
              <Stat value={overview.degreeLevels.master} label={t("country.masters")} to={explore({ degree: "master" })} />
              <Stat value={overview.bdConfirmed} label={t("country.bdConfirmed")} />
            </div>
            <p className="mt-4 flex items-start gap-2 text-sm text-ink-muted">
              <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
              {t("country.confirm")}
            </p>
          </section>
        )}

        {!loading && !nothing && (
          <div className="mt-12 flex flex-col items-start gap-4 rounded-2xl bg-brand-soft p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-semibold text-ink">{t("country.notFound")}</p>
              <p className="mt-1 text-sm text-ink-muted">{t("country.notFoundText")}</p>
            </div>
            <Link to="/services" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">
              <Send size={15} aria-hidden="true" /> {t("country.askFree")}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

// The study and research openings in a country, as the usual cards, 9 at a time.
function StudyList({ country, type, title, exploreTo }) {
  const { t } = useLanguage();
  const [state, setState] = useState({ items: [], page: 0, pages: 1, loading: true, error: false });

  // The parent remounts this list (key) when the country or the kind changes.
  useEffect(() => {
    let ignore = false;
    const q = new URLSearchParams({ country, page: "1", ...(type && { type }) });
    api(`/opportunities?${q}`)
      .then((d) => { if (!ignore) setState({ items: d.opportunities || [], page: 1, pages: d.pages || 1, loading: false, error: false }); })
      .catch(() => { if (!ignore) setState((s) => ({ ...s, loading: false, error: true })); });
    return () => { ignore = true; };
  }, [country, type]);
  // "Show more" and "Try again"
  const load = (page) => {
    setState((s) => ({ ...s, loading: true, error: false }));
    const q = new URLSearchParams({ country, page: String(page), ...(type && { type }) });
    api(`/opportunities?${q}`)
      .then((d) => setState((s) => ({ items: page === 1 ? d.opportunities || [] : [...s.items, ...(d.opportunities || [])], page, pages: d.pages || 1, loading: false, error: false })))
      .catch(() => setState((s) => ({ ...s, loading: false, error: true })));
  };

  return (
    <section aria-labelledby="country-study" className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="country-study" className="text-2xl font-semibold text-ink">{title}</h2>
        <Link to={exploreTo} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand-text hover:underline">
          {t("country.openExplorer")} <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
      {state.error && (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{t("opps.error")}</span>
          <button type="button" onClick={() => load(state.page || 1)} className="min-h-10 rounded-full px-3 font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}
      {state.loading && state.items.length === 0 && (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-line" />)}
        </div>
      )}
      {state.items.length > 0 && (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {state.items.map((item) => <OpportunityCard key={item._id} item={item} />)}
        </div>
      )}
      {state.page > 0 && state.page < state.pages && (
        <div className="mt-6 text-center">
          <button type="button" onClick={() => load(state.page + 1)} disabled={state.loading}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-raised px-6 text-sm font-semibold text-ink transition hover:border-brand-text/60 disabled:opacity-60">
            {state.loading && <Loader2 size={15} className="animate-spin" aria-hidden="true" />} {t("country.showMore")}
          </button>
        </div>
      )}
    </section>
  );
}
