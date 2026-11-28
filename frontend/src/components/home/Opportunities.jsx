import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, CalendarClock, MapPin, Sparkles } from "lucide-react";
import { api } from "../../lib/api";
import { useHomepage } from "../../context/HomepageContext";
import { flagFor } from "../../lib/countries";
import { typeLabels, fundingLabels, deadlineInfo, isClosed } from "../../lib/opportunityOptions";
import OpportunityCard from "../OpportunityCard";
import OpportunityVisual from "../OpportunityVisual";
import Badge from "../Badge";
import EmptyStateArt from "../../assets/illustrations/EmptyStateArt";

// A dynamic "Opportunity Explorer" that pulls REAL published data from the backend.
// If the admin has featured specific opportunities in the Homepage CMS, those are
// shown first (in the chosen order). Otherwise the newest published are used.
export default function Opportunities() {
  const { featured } = useHomepage();
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;

    // Ask for the newest published opportunities and the category list together.
    Promise.all([api("/opportunities"), api("/categories")])
      .then(([oppData, catData]) => {
        if (ignore) return;
        setItems(oppData.opportunities || []);
        setCategories((catData.categories || []).filter((c) => c.kind === "category"));
      })
      .catch(() => { if (!ignore) setError(true); })
      .finally(() => { if (!ignore) setLoading(false); });

    return () => { ignore = true; };
  }, [reloadKey]);

  const retry = () => {
    setLoading(true);
    setError(false);
    setReloadKey((key) => key + 1);
  };

  // Use featured opportunities when the CMS provides them; otherwise the newest published.
  const shown = featured && featured.length > 0 ? featured : items;

  // Pick the spotlight: the open deadline closest to today, otherwise the first item.
  // This is a real record, never a made-up example.
  const spotlight = (() => {
    if (shown.length === 0) return null;
    const open = shown.filter((item) => item.deadline && !isClosed(item.deadline));
    if (open.length === 0) return shown[0];
    return [...open].sort((a, b) => new Date(a.deadline) - new Date(b.deadline))[0];
  })();

  const rest = shown.filter((item) => item._id !== spotlight?._id).slice(0, 6);
  const spotlightDeadline = spotlight ? deadlineInfo(spotlight.deadline) : null;

  return (
    <section id="opportunities" className="bg-page py-12 md:py-16">
      <div className="mx-auto max-w-7xl px-6">

        {/* Heading */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold uppercase tracking-widest text-brand-text">
              Explore your possibilities
              {featured?.length > 0 && <Badge tone="brand">Featured by our team</Badge>}
            </p>
            <h2 className="mt-3 text-3xl font-semibold text-ink md:text-4xl">
              Find your next opportunity.
            </h2>
            <p className="mt-3 max-w-xl leading-7 text-ink-muted">
              Discover scholarships, universities and study destinations published by our team,
              each with an official link so you can confirm the details yourself.
            </p>
          </div>
          <Link to="/opportunities" className="inline-flex items-center gap-1.5 font-semibold text-brand-text hover:underline">
            Explore all opportunities <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        {/* Category chips (real categories) */}
        {!loading && !error && categories.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {categories.map((c) => (
              <Link
                key={c.slug}
                to={`/opportunities?category=${encodeURIComponent(c.slug)}`}
                className="rounded-full border border-line bg-surface px-4 py-1.5 text-sm font-medium text-ink transition hover:border-brand-text hover:text-brand-text"
              >
                {c.name}
              </Link>
            ))}
          </div>
        )}

        {/* Loading skeletons */}
        {loading && (
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl bg-line" />
            ))}
          </div>
        )}

        {/* Error */}
        {error && !loading && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
            <span>We could not load opportunities right now.</span>
            <button onClick={retry} className="font-semibold underline">
              Try again
            </button>
          </div>
        )}

        {/* Empty (nothing published yet) */}
        {!loading && !error && shown.length === 0 && (
          <div className="mt-8 grid items-center gap-6 rounded-2xl border border-dashed border-line bg-surface p-8 text-center sm:grid-cols-[auto_1fr] sm:text-left">
            <EmptyStateArt className="mx-auto h-28 w-40" />
            <div>
              <p className="font-medium text-ink">No opportunities have been published yet</p>
              <p className="mt-1 text-sm text-ink-muted">
                Our team is checking the first listings. In the meantime, browse the guidance library.
              </p>
              <Link to="/guidance" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text hover:underline">
                Read FAQs &amp; guidance <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}

        {/* SPOTLIGHT: one real opportunity, presented with more space */}
        {!loading && !error && spotlight && (
          <article className="group relative mt-8 grid overflow-hidden rounded-3xl border border-line bg-surface shadow-sm transition hover:border-brand-text/40 hover:shadow-lg md:grid-cols-2">
            <OpportunityVisual item={spotlight} className="aspect-[16/10] md:aspect-auto md:h-full" />

            <div className="flex flex-col justify-center p-6 md:p-8">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-brand-text">
                <Sparkles size={13} aria-hidden="true" /> Spotlight
              </p>

              <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                <span aria-hidden="true" className="text-base leading-none">{flagFor(spotlight.country)}</span>
                <span className="inline-flex items-center gap-1"><MapPin size={12} aria-hidden="true" /> {spotlight.country}</span>
                <span aria-hidden="true">·</span>
                <span>{typeLabels[spotlight.type]}</span>
              </p>

              <h3 className="mt-2 text-2xl font-semibold leading-tight text-ink md:text-3xl">
                <Link to={`/opportunities/${spotlight._id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                  {spotlight.title}
                </Link>
              </h3>

              {spotlight.description && (
                <p className="mt-2 line-clamp-3 text-sm leading-7 text-ink-muted">{spotlight.description}</p>
              )}

              <div className="mt-4 flex flex-wrap gap-2">
                {spotlight.deadline && (
                  <Badge tone={spotlightDeadline.tone}>
                    <CalendarClock size={13} aria-hidden="true" /> {spotlightDeadline.label}
                  </Badge>
                )}
                {spotlight.fundingType && spotlight.fundingType !== "not-applicable" && (
                  <Badge tone={spotlight.fundingType === "fully-funded" ? "brand" : "muted"}>
                    {fundingLabels[spotlight.fundingType]}
                  </Badge>
                )}
              </div>

              <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text">
                View details <ArrowRight size={15} aria-hidden="true" className="transition group-hover:translate-x-0.5" />
              </span>
            </div>
          </article>
        )}

        {/* Real cards (the spotlight is not repeated) */}
        {!loading && !error && rest.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((item) => (
              <OpportunityCard key={item._id} item={item} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
