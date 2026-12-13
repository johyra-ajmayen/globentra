import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Settings, Sparkles } from "lucide-react";
import RecommendationList, { RecommendationEmpty } from "../components/RecommendationList";
import { useRecommendations } from "../lib/useRecommendations";
import { useLanguage } from "../context/LanguageContext";
import { englishTestLabel } from "../lib/englishTests";
import { api } from "../lib/api";

// "Recommended for you" (feature 1): up to 12 open opportunities that fit the study profile,
// with a short summary of what the student is looking for and a filter by country.

// The study profile as a few short chips: degree, fields, countries, CGPA, English.
function ProfileSummary() {
  const { t, n, country } = useLanguage();
  const [profile, setProfile] = useState(null);
  useEffect(() => {
    let ignore = false;
    api("/account/study-profile")
      .then((d) => { if (!ignore && d.complete) setProfile(d.profile); })
      .catch(() => {});
    return () => { ignore = true; };
  }, []);
  if (!profile) return null;
  const chips = [
    profile.degree && t(`degree.${profile.degree}`),
    ...(profile.fields || []),
    ...(profile.countries || []).map((c) => country(c)),
    profile.cgpa != null && t("rec.chipCgpa", { cgpa: n(profile.cgpa, { minimumFractionDigits: 1, maximumFractionDigits: 2 }) }),
    profile.englishTest && profile.englishScore != null && `${englishTestLabel(t, profile.englishTest)} ${n(profile.englishScore)}`,
    profile.funding && t(`funding.${profile.funding}`),
  ].filter(Boolean);
  if (!chips.length) return null;
  return (
    <div className="mt-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-white/80">{t("rec.lookingFor")}</p>
      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={t("rec.lookingFor")}>
        {chips.map((chip) => <li key={chip} className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium text-white">{chip}</li>)}
      </ul>
    </div>
  );
}

export default function RecommendationsPage() {
  const { t, n, country } = useLanguage();
  const { loading, profileSet, items, error } = useRecommendations(12);
  const [place, setPlace] = useState("");
  const countries = [...new Set(items.map((i) => i.country).filter(Boolean))].sort();
  const shown = place ? items.filter((i) => i.country === place) : items;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#5B3E96] p-6 text-white shadow-lg shadow-brand/20 sm:p-8">
        <div aria-hidden="true" className="absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-widest text-white/80">
              <Sparkles size={15} aria-hidden="true" /> {t("rec.eyebrow")}
            </p>
            <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t("rec.heading")}</h1>
            <p className="mt-2 text-sm leading-6 text-white/85">{t("rec.intro")}</p>
          </div>
          <Link to="/settings#study-profile" className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#5B3E96] transition hover:bg-white/90">
            <Settings size={14} aria-hidden="true" /> {t("rec.editProfile")}
          </Link>
        </div>
        <div className="relative"><ProfileSummary /></div>
      </section>

      <div className="mt-6">
        {loading && <div className="grid gap-5 md:grid-cols-2" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="h-72 animate-pulse rounded-2xl bg-line" />)}</div>}
        {!loading && error && <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">{error}</p>}
        {!loading && !error && items.length === 0 && <RecommendationEmpty profileSet={profileSet} full />}
        {!loading && items.length > 0 && (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-muted" aria-live="polite">
                {shown.length === 1 ? t("rec.countOne") : t("rec.count", { count: n(shown.length) })}
              </p>
              {countries.length > 1 && (
                <div role="group" aria-label={t("rec.filter")} className="flex flex-wrap gap-1.5">
                  {["", ...countries].map((c) => (
                    <button
                      key={c || "all"}
                      type="button"
                      aria-pressed={place === c}
                      onClick={() => setPlace(c)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${place === c ? "bg-brand text-white" : "border border-line bg-surface text-ink hover:border-brand-text"}`}
                    >
                      {c ? country(c) : t("rec.allCountries")}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <RecommendationList items={shown} />
          </>
        )}
      </div>

      <p className="mt-8 text-center text-xs text-ink-muted">{t("dash.confirm")}</p>
    </div>
  );
}
