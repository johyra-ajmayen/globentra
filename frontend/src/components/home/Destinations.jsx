import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowRight, LayoutGrid, MapPin, Search, X } from "lucide-react";
import { api } from "../../lib/api";
import { flagFor } from "../../lib/countries";
import { countryPhoto } from "../../lib/placePhotos";
import { typeVisuals } from "../../lib/opportunityVisuals";
import { SERVICES } from "../../lib/services";
import { useLanguage } from "../../context/LanguageContext";
import { useHomepage } from "../../context/HomepageContext";
import Landmark from "../../assets/illustrations/Landmark";
import Reveal from "../Reveal";
import KindChip from "../KindChip";

// The order the kind filters appear in (only kinds that have listings are shown).
const KIND_ORDER = ["scholarship", "university", "fellowship", "exchange", "course", "event", "destination"];
// The services with options by country (medical, travel, jobs, academic, relocation).
const SERVICE_KINDS = SERVICES.map((s) => s.kind);
const serviceIcon = Object.fromEntries(SERVICES.map((s) => [s.kind, s.icon]));
// How many country tiles the homepage shows; the last cell opens the full list (/destinations).
const HOME_TILES = 7;

// Where people can go, and what is open there.
// The live backend says, for every country, how many published opportunities of
// each kind it has (scholarships, universities, fellowships, exchanges, courses,
// events) and how many service options (medical, travel, jobs, academic,
// relocation). Visitors filter by kind with one tap; each tile shows its counts
// and opens the matching list. When the admin has configured featured destinations
// in the Homepage CMS, their labels and order are used for those countries.
// full: the countries page (/destinations): every country, a search box and sorting, and the
// chosen kind kept in the address (?kind=) so it survives Back. Otherwise the homepage section:
// the first few countries and a tile that opens the full page.
export default function Destinations({ full = false }) {
  const { t, n, country } = useLanguage();
  const { content } = useHomepage();
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [params, setParams] = useSearchParams();
  const [homeKind, setHomeKind] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("most"); // "most": most listings first; "az": by name
  const kind = full ? params.get("kind") || "all" : homeKind;

  useEffect(() => {
    let ignore = false;
    // Either list may fail on its own: the section shows whatever loaded.
    Promise.allSettled([api("/opportunities/filters"), api("/services/options/places")])
      .then(([opps, svc]) => {
        if (ignore) return;
        const data = opps.status === "fulfilled" ? opps.value : {};
        // Older backends only send country names; treat them as "count unknown".
        const list = data.destinations?.length
          ? data.destinations
          : (data.countries || []).map((name) => ({ country: name, total: 0, types: {} }));
        const byName = new Map(list.map((d) => [d.country, { ...d, services: {} }]));
        for (const place of (svc.status === "fulfilled" && svc.value.places) || []) {
          const d = byName.get(place.country) || { country: place.country, total: 0, types: {}, services: {} };
          d.services = place.services || {};
          d.total += place.total || 0;
          byName.set(place.country, d);
        }
        setDestinations([...byName.values()].sort((a, b) => b.total - a.total || a.country.localeCompare(b.country)));
      })
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, []);

  // CMS featured destinations come first, with their own labels.
  const configured = content?.featuredDestinations;
  const tiles = useMemo(() => {
    const byName = new Map(destinations.map((d) => [d.country, d]));
    const featured = (configured || []).map((d) => ({
      ...(byName.get(d.country) || { country: d.country, total: 0, types: {}, services: {} }),
      label: d.label,
    }));
    const featuredNames = new Set(featured.map((d) => d.country));
    return [...featured, ...destinations.filter((d) => !featuredNames.has(d.country))];
  }, [configured, destinations]);

  // The kinds that actually have listings, with how many in total: opportunities first,
  // then the services.
  const kinds = useMemo(() => {
    const totals = {};
    for (const d of destinations) {
      for (const [type, count] of Object.entries({ ...d.types, ...d.services })) totals[type] = (totals[type] || 0) + count;
    }
    return [...KIND_ORDER, ...SERVICE_KINDS].filter((type) => totals[type] > 0).map((type) => ({ type, count: totals[type] }));
  }, [destinations]);
  const label = (type) => (SERVICE_KINDS.includes(type) ? t(`dest.svc.${type}`) : t(`types.${type}`));
  const iconOf = (type) => serviceIcon[type] || typeVisuals[type]?.icon || MapPin;

  const byKind = kind === "all"
    ? tiles
    : tiles
        .filter((d) => countOf(d, kind) > 0)
        .sort((a, b) => countOf(b, kind) - countOf(a, kind) || a.country.localeCompare(b.country));
  // The search matches the English name, the name in the reader's language and the CMS label.
  const term = query.trim().toLowerCase();
  const searched = full && term
    ? byKind.filter((d) => [d.country, country(d.country), d.label].some((v) => v && v.toLowerCase().includes(term)))
    : byKind;
  const nameOf = (d) => d.label || country(d.country);
  // Country names sit right under the page title on the countries page (h1), under the section
  // title (h2) on the homepage.
  const TileHeading = full ? "h2" : "h3";
  const filtered = full && sort === "az" ? [...searched].sort((a, b) => nameOf(a).localeCompare(nameOf(b))) : searched;
  const visible = full ? filtered : filtered.slice(0, HOME_TILES);

  const pick = (next) => {
    if (!full) { setHomeKind(next); return; }
    setParams((q) => {
      if (next === "all") q.delete("kind"); else q.set("kind", next);
      return q;
    }, { replace: true, preventScrollReset: true });
  };
  const fullListLink = `/destinations${kind === "all" ? "" : `?kind=${kind}`}`;
  // Every country opens its own page with everything there; a chosen kind opens that kind first.
  const tileLink = (d) => `/destinations/${encodeURIComponent(d.country)}${kind === "all" ? "" : `?kind=${kind}`}`;
  const countText = (count) => t(count === 1 ? "dest.countOne" : "dest.countMany", { count: n(count) });

  return (
    <section id={full ? undefined : "destinations"} className={full ? "bg-page py-10 md:py-14" : "scroll-mt-20 border-y border-line bg-surface py-12 md:py-16"} aria-labelledby="dest-heading">
      <div className="mx-auto max-w-7xl px-6">

        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("dest.eyebrow")}</p>
          {full
            ? <h1 id="dest-heading" className="mt-3 text-3xl font-semibold text-ink md:text-4xl">{t("dest.pageHeading")}</h1>
            : <h2 id="dest-heading" className="mt-3 text-3xl font-semibold text-ink md:text-4xl">{t("dest.heading")}</h2>}
          <p className="mt-3 leading-7 text-ink-muted">{full ? t("dest.pageIntro") : t("dest.intro")}</p>
        </Reveal>

        {/* The countries page: search by name and sort */}
        {full && (
          <div className="mx-auto mt-8 flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="dest-search" className="block text-sm font-medium text-ink">{t("dest.searchLabel")}</label>
              <div className="relative mt-1">
                <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                <input id="dest-search" type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("dest.searchPlaceholder")} autoComplete="off"
                  className="min-h-11 w-full rounded-xl border border-line bg-surface pl-9 pr-10 text-sm text-ink placeholder:text-ink-muted focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-brand-text/30" />
                {query && (
                  <button type="button" onClick={() => setQuery("")} aria-label={t("dest.clearSearch")}
                    className="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted hover:text-ink">
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            <div>
              <label htmlFor="dest-sort" className="block text-sm font-medium text-ink">{t("dest.sortLabel")}</label>
              <select id="dest-sort" value={sort} onChange={(e) => setSort(e.target.value)}
                className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-brand-text/30 sm:w-auto">
                <option value="most">{t("dest.sortMost")}</option>
                <option value="az">{t("dest.sortAz")}</option>
              </select>
            </div>
          </div>
        )}

        {/* One tap filters the countries: study and research kinds on one row, the services on
            the next, so both are visible on a phone (each row scrolls sideways there). */}
        {kinds.length > 1 && (
          <div role="group" aria-label={t("dest.filterLabel")} className="mt-8 space-y-2">
            {[
              [{ type: "all", count: tiles.reduce((sum, d) => sum + (d.total || 0), 0) }, ...kinds.filter((k) => !SERVICE_KINDS.includes(k.type))],
              kinds.filter((k) => SERVICE_KINDS.includes(k.type)),
            ].filter((row) => row.length).map((row) => (
              <div key={row[0].type} className="-mx-6 overflow-x-auto px-6 pb-1 pr-16 [mask-image:linear-gradient(to_right,#000_80%,transparent)] md:pr-6 md:[mask-image:none]">
                <div className="flex w-max gap-2 md:mx-auto md:w-auto md:flex-wrap md:justify-center">
                  {row.map(({ type, count }) => (
                    <KindChip key={type} active={kind === type} onClick={() => pick(type)}
                      icon={type === "all" ? LayoutGrid : iconOf(type)} label={type === "all" ? t("dest.allKinds") : label(type)} count={n(count)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Screen readers hear how many countries match the chosen kind */}
        <p className="sr-only" aria-live="polite">
          {loading ? "" : t("dest.matching", { count: n(filtered.length) })}
        </p>

        <ul className="mt-6 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {loading && tiles.length === 0
            ? Array.from({ length: 4 }).map((_, i) => (
                <li key={i} className="aspect-4/5 animate-pulse rounded-2xl bg-line" />
              ))
            : visible.map((d, index) => {
                const name = d.country;
                const photo = countryPhoto(name); // a real photo when we have one
                const count = countOf(d, kind);
                // Up to three kinds this country has, most first
                const badges = Object.entries({ ...d.types, ...d.services })
                  .filter(([type, c]) => c > 0 && (typeVisuals[type] || serviceIcon[type]))
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 3);
                return (
                  <li key={name}>
                    <Reveal delay={Math.min(index, 7) * 60} className="h-full">
                      <Link
                        to={tileLink(d)}
                        className="group relative flex aspect-4/5 flex-col justify-between overflow-hidden rounded-2xl border border-line bg-linear-to-br from-brand-soft to-surface p-4 transition duration-300 hover:-translate-y-1 hover:border-brand-text/60 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-text focus-visible:ring-offset-2 motion-reduce:transform-none sm:p-5"
                      >
                        {photo ? (
                          <>
                            {/* Decorative: the country name is written on the tile */}
                            <img
                              src={photo.src}
                              alt=""
                              width={1200}
                              height={675}
                              loading="lazy"
                              decoding="async"
                              className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none"
                              onError={(e) => { e.currentTarget.style.display = "none"; }}
                            />
                            {/* Dark fade keeps the white text readable on any photo */}
                            <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/85 via-black/30 to-black/10" />
                          </>
                        ) : (
                          /* Illustrated landmark silhouette (decorative) */
                          <Landmark country={name} className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full text-brand-text" />
                        )}

                        <div className="relative flex items-start justify-between gap-2">
                          {/* The flag only on illustrated tiles: a photo already shows the place */}
                          <span aria-hidden="true" className="text-4xl leading-none drop-shadow-sm transition-transform duration-300 group-hover:scale-110 motion-reduce:transform-none sm:text-5xl">
                            {photo ? "" : flagFor(name)}
                          </span>
                          {/* Kinds available here, as small icons */}
                          {badges.length > 0 && (
                            <span aria-hidden="true" className="flex gap-1">
                              {badges.map(([type]) => {
                                const Icon = iconOf(type);
                                return (
                                  <span key={type} className={`inline-flex h-7 w-7 items-center justify-center rounded-full ${photo ? "bg-white/90 text-[#282333]" : "bg-surface text-brand-text"} shadow-sm`}>
                                    <Icon size={14} />
                                  </span>
                                );
                              })}
                            </span>
                          )}
                        </div>

                        <div className="relative">
                          {count > 0 && (
                            <p className={`flex items-center gap-1.5 text-xs font-semibold ${photo ? "text-white/90" : "text-ink-muted"}`}>
                              <MapPin size={12} aria-hidden="true" />
                              {kind === "all" ? countText(count) : `${n(count)} · ${label(kind)}`}
                            </p>
                          )}
                          <TileHeading className={`mt-1 font-display text-lg font-semibold leading-tight sm:text-xl ${photo ? "text-white" : "text-ink"}`}>{d.label || country(name)}</TileHeading>
                          {/* Spelled out for screen readers: the icons above are decorative */}
                          {badges.length > 0 && (
                            <span className="sr-only">
                              {badges.map(([type, c]) => `${n(c)} ${label(type)}`).join(", ")}
                            </span>
                          )}
                          <span className={`mt-1 inline-flex items-center gap-1 text-sm font-medium ${photo ? "text-warm" : "text-brand-text"}`}>
                            {t("dest.explore")}
                            <ArrowRight size={14} aria-hidden="true" className="transition group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </Link>
                    </Reveal>
                  </li>
                );
              })}

          {/* Homepage: the last cell opens the countries page, keeping the chosen kind */}
          {!loading && !full && (
            <li>
              <Link
                to={fullListLink}
                className="group flex aspect-4/5 h-full flex-col justify-between rounded-2xl bg-brand p-4 text-white transition hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-text focus-visible:ring-offset-2 sm:p-5"
              >
                <MapPin size={28} aria-hidden="true" className="text-warm" />
                <div>
                  <h3 className="font-display text-lg font-semibold leading-tight sm:text-xl">
                    {t("dest.allTitle")}
                  </h3>
                  <p className="mt-1 text-sm text-white/90">{t("dest.allText", { count: n(filtered.length) })}</p>
                  <span className="mt-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition group-hover:translate-x-1">
                    <ArrowRight size={16} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            </li>
          )}
        </ul>

        {/* The countries page: nothing matches the search */}
        {full && !loading && filtered.length === 0 && (
          <div role="status" className="mt-6 rounded-2xl border border-line bg-surface p-8 text-center">
            <p className="font-semibold text-ink">{term ? t("dest.noMatch", { query: query.trim() }) : t("dest.noneOfKind")}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              {term && (
                <button type="button" onClick={() => setQuery("")}
                  className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-semibold text-ink hover:border-brand-text">
                  {t("dest.clearSearch")}
                </button>
              )}
              <Link to="/services" className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">
                {t("country.askFree")}
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// How many listings of a kind ("all", an opportunity type or a service) a country has.
function countOf(d, kind) {
  if (kind === "all") return d.total || 0;
  return d.services?.[kind] || d.types?.[kind] || 0;
}

