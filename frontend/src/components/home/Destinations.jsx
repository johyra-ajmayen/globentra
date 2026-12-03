import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, MapPin } from "lucide-react";
import { api } from "../../lib/api";
import { flagFor } from "../../lib/countries";
import { countryPhoto } from "../../lib/placePhotos";
import { useLanguage } from "../../context/LanguageContext";
import { useHomepage } from "../../context/HomepageContext";
import Landmark from "../../assets/illustrations/Landmark";
import Reveal from "../Reveal";

// A visually engaging destination grid.
// When the admin has configured featured destinations in the Homepage CMS, those
// are shown. Otherwise the country list comes from the live backend (countries that
// actually have published opportunities). Flags are Unicode emoji (no image files).
export default function Destinations() {
  const { t, country } = useLanguage();
  const { content } = useHomepage();
  const [countries, setCountries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Skip the live fetch entirely when the CMS already provides destinations.
    if (content?.featuredDestinations?.length) {
      Promise.resolve().then(() => setLoading(false));
      return;
    }

    let ignore = false;
    api("/opportunities/filters")
      .then((data) => { if (!ignore) setCountries(data.countries || []); })
      .catch(() => {}) // on failure the section simply shows the "all countries" tile
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, [content]);

  // Prefer the CMS-configured destinations; otherwise the live country list.
  const configured = content?.featuredDestinations || [];
  const tiles = configured.length
    ? configured.map((d) => ({ name: d.country, label: d.label }))
    : countries.map((name) => ({ name, label: "" }));

  return (
    <section className="border-y border-line bg-surface py-12 md:py-16">
      <div className="mx-auto max-w-7xl px-6">

        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("dest.eyebrow")}</p>
          <h2 className="mt-3 text-3xl font-semibold text-ink md:text-4xl">{t("dest.heading")}</h2>
          <p className="mt-3 leading-7 text-ink-muted">
            {t("dest.intro")}
          </p>
        </Reveal>

        <div className="mt-8 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {loading && tiles.length === 0
            ? Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="aspect-4/5 animate-pulse rounded-2xl bg-line" />
              ))
            : tiles.map(({ name, label }, index) => {
                const photo = countryPhoto(name); // a real photo when we have one
                return (
                <Reveal key={name} delay={index * 80}>
                  <Link
                    to={`/opportunities?country=${encodeURIComponent(name)}`}
                    className="group relative flex aspect-4/5 flex-col justify-between overflow-hidden rounded-2xl border border-line bg-linear-to-br from-brand-soft to-surface p-5 transition duration-300 hover:-translate-y-1 hover:border-brand-text/60 hover:shadow-lg motion-reduce:transform-none"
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
                        {/* Dark fade at the bottom keeps the white text readable on any photo */}
                        <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/80 via-black/25 to-black/5" />
                      </>
                    ) : (
                      /* Illustrated landmark silhouette (decorative) */
                      <Landmark country={name} className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full text-brand-text" />
                    )}
                    {/* The flag only on illustrated tiles: a photo already shows the place
                        (and Windows draws flag emoji as letters, which look odd on a photo). */}
                    <span aria-hidden="true" className="relative text-4xl leading-none drop-shadow-sm transition-transform duration-300 group-hover:scale-110 motion-reduce:transform-none sm:text-5xl">
                      {photo ? "" : flagFor(name)}
                    </span>
                    <div className="relative">
                      <p className={`flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide ${photo ? "text-white/85" : "text-ink-muted"}`}>
                        <MapPin size={12} aria-hidden="true" /> {t("dest.tile")}
                      </p>
                      <h3 className={`mt-1 font-display text-lg font-semibold leading-tight sm:text-xl ${photo ? "text-white" : "text-ink"}`}>{label || country(name)}</h3>
                      <span className={`mt-1 inline-flex items-center gap-1 text-sm font-medium ${photo ? "text-warm" : "text-brand-text"}`}>
                        {t("dest.explore")}
                        <ArrowRight size={14} aria-hidden="true" className="transition group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                </Reveal>
                );
              })}

          {/* Always-present "all countries" tile */}
          {!loading && (
            <Reveal delay={tiles.length * 80}>
              <Link
                to="/opportunities"
                className="group flex aspect-4/5 flex-col justify-between rounded-2xl bg-brand p-5 text-white transition hover:bg-brand-hover"
              >
                <MapPin size={28} aria-hidden="true" className="text-warm" />
                <div>
                  <h3 className="font-display text-lg font-semibold leading-tight sm:text-xl">{t("dest.allTitle")}</h3>
                  <p className="mt-1 text-sm text-white/80">{t("dest.allText")}</p>
                  <span className="mt-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition group-hover:translate-x-1">
                    <ArrowRight size={16} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            </Reveal>
          )}
        </div>
      </div>
    </section>
  );
}