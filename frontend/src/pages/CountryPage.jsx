import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, GraduationCap, MapPin } from "lucide-react";
import { api } from "../lib/api";
import { countryPhoto } from "../lib/placePhotos";
import { usePageTitle } from "../lib/usePageTitle";
import { useLanguage } from "../context/LanguageContext";
import CountryGuide from "../components/CountryGuide";
import DeadlineTime from "../components/DeadlineTime";

// A country page: the team's published study guide for the country, if there is one (costs,
// English tests, visa steps, timeline, Bangladesh paperwork; written and checked by an admin,
// Phase 1), and what GLOBENTRA lists there now, built from its own published data: by kind,
// degree and funding, what closes soon, and how many listings confirm that Bangladeshi
// applicants can apply. Everything links into the explorer.

const TYPE_KEYS = {
  scholarship: "type.scholarship", university: "type.university", destination: "type.destination",
  fellowship: "type.fellowship", exchange: "type.exchange", course: "type.course", event: "type.event",
};

function Stat({ value, label, to }) {
  const { n } = useLanguage();
  const inner = (
    <>
      <span className="block text-3xl font-semibold tabular-nums text-ink">{n(value)}</span>
      <span className="mt-1 block text-sm text-ink-muted">{label}</span>
    </>
  );
  return to ? (
    <Link to={to} className="block rounded-2xl border border-line bg-surface p-5 transition hover:border-brand-text">{inner}</Link>
  ) : (
    <div className="rounded-2xl border border-line bg-surface p-5">{inner}</div>
  );
}

export default function CountryPage() {
  const { country: param } = useParams();
  const { t, country: countryName } = useLanguage();
  const [result, setResult] = useState({ key: null, data: null, guide: null, error: "", notFound: false });

  useEffect(() => {
    let ignore = false;
    const listings = api(`/opportunities/countries/${encodeURIComponent(param)}`)
      .then((data) => ({ data }), (err) => ({ error: err.message, notFound: err.status === 404 }));
    // No guide (404) or a failed guide request simply means the page shows the listings only.
    const guide = api(`/country-guides/${encodeURIComponent(param)}`).then((d) => d.guide, () => null);
    Promise.all([listings, guide]).then(([l, g]) => {
      if (!ignore) setResult({ key: param, data: l.data || null, guide: g, error: l.error || "", notFound: Boolean(l.notFound) });
    });
    return () => { ignore = true; };
  }, [param]);

  const loading = result.key !== param;
  const data = result.data;
  const guide = result.guide;
  const name = data?.country || guide?.country || param;
  const label = countryName(name);
  usePageTitle(data || guide ? label : null);
  const photo = countryPhoto(name);
  const explore = (extra = {}) => `/opportunities?${new URLSearchParams({ country: name, ...extra })}`;

  return (
    <div>
      <section className="relative overflow-hidden border-b border-line bg-surface">
        {photo && (
          <>
            <img src={photo.src} alt="" width={1920} height={1080} className="absolute inset-0 h-full w-full object-cover" />
            <div aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-black/80 via-black/55 to-black/20" />
          </>
        )}
        <div className={`relative mx-auto max-w-6xl px-6 py-14 md:py-20 ${photo ? "text-white" : "text-ink"}`}>
          <Link to="/opportunities" className={`inline-flex items-center gap-1 text-sm font-medium hover:underline ${photo ? "text-white/90" : "text-brand-text"}`}>
            <ArrowLeft size={15} aria-hidden="true" /> {t("country.back")}
          </Link>
          <p className={`mt-5 flex items-center gap-1.5 text-sm font-semibold uppercase tracking-widest ${photo ? "text-warm" : "text-brand-text"}`}>
            <MapPin size={15} aria-hidden="true" /> {t("country.eyebrow")}
          </p>
          <h1 className="mt-2 text-4xl font-semibold md:text-5xl">{label}</h1>
          {data && (
            <p className={`mt-3 max-w-2xl text-lg ${photo ? "text-white/90" : "text-ink-muted"}`}>
              {t("country.intro", { open: data.open, country: label })}
            </p>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-6 py-10">
        {loading && <div className="h-64 animate-pulse rounded-2xl bg-line" aria-busy="true" />}

        {!loading && guide && (
          <div className="mb-12">
            <CountryGuide guide={guide} />
          </div>
        )}

        {!loading && result.error && (
          <div role="alert" className="rounded-2xl border border-line bg-surface p-8 text-center">
            <p className="font-medium text-ink">{result.notFound ? t("country.none", { country: label }) : result.error}</p>
            <Link to="/opportunities" className="mt-3 inline-block text-sm font-semibold text-brand-text hover:underline">{t("country.browseAll")}</Link>
          </div>
        )}

        {!loading && data && (
          <>
            {/* With a guide above, the listings get a visible heading of their own. */}
            <h2 className={guide ? "mb-4 text-2xl font-semibold text-ink" : "sr-only"}>{guide ? t("guide.listings", { country: label }) : t("country.atAGlance")}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat value={data.open} label={t("country.openNow")} to={explore()} />
              <Stat value={data.fullyFunded} label={t("country.fullyFunded")} to={explore({ funding: "fully-funded" })} />
              <Stat value={data.degreeLevels.master} label={t("country.masters")} to={explore({ degree: "master" })} />
              <Stat value={data.bdConfirmed} label={t("country.bdConfirmed")} />
            </div>

            <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.3fr]">
              <section aria-labelledby="by-type">
                <h2 id="by-type" className="text-xl font-semibold text-ink">{t("country.byType")}</h2>
                {data.byType.length === 0 ? (
                  <p className="mt-3 text-sm text-ink-muted">{t("country.nothingOpen")}</p>
                ) : (
                  <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                    {data.byType.map(({ type, count }) => (
                      <li key={type}>
                        <Link to={explore({ type })} className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-ink hover:bg-brand-soft">
                          <span className="flex items-center gap-2"><GraduationCap size={16} className="text-brand-text" aria-hidden="true" /> {t(TYPE_KEYS[type] || "type.scholarship")}</span>
                          <span className="flex items-center gap-2 font-semibold tabular-nums">{count} <ArrowRight size={14} aria-hidden="true" /></span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="closing-soon">
                <h2 id="closing-soon" className="text-xl font-semibold text-ink">{t("country.closingSoon")}</h2>
                {data.closingSoon.length === 0 ? (
                  <p className="mt-3 text-sm text-ink-muted">{t("country.noDeadlines")}</p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {data.closingSoon.map((o) => (
                      <li key={o._id}>
                        <Link to={`/opportunities/${o._id}`} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-brand-text">
                          <CalendarClock size={18} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
                          <span className="min-w-0">
                            <span className="block font-semibold text-ink">{o.title}</span>
                            <span className="block text-sm text-ink-muted">{o.organization} · <DeadlineTime value={o.deadline} timeZone={o.deadlineTimeZone} labelKey="country.deadline" /></span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand-soft p-6">
              <p className="flex items-start gap-2 text-sm text-ink">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
                {t("country.confirm")}
              </p>
              <Link to={explore()} className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover">
                {t("country.seeAll", { count: data.total, country: label })}
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
