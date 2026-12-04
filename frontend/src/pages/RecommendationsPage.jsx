import { Link } from "react-router";
import { Settings } from "lucide-react";
import RecommendationList, { RecommendationEmpty } from "../components/RecommendationList";
import { useRecommendations } from "../lib/useRecommendations";
import { useLanguage } from "../context/LanguageContext";

// "Recommended for you" (feature 1): up to 12 open opportunities that fit the study profile.
export default function RecommendationsPage() {
  const { t } = useLanguage();
  const { loading, profileSet, items, error } = useRecommendations(12);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("rec.eyebrow")}</p>
          <h1 className="mt-1 text-3xl font-semibold text-ink md:text-4xl">{t("rec.heading")}</h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">{t("rec.intro")}</p>
        </div>
        <Link to="/settings#study-profile" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-brand-soft">
          <Settings size={14} aria-hidden="true" /> {t("rec.editProfile")}
        </Link>
      </div>

      <div className="mt-6">
        {loading && <div className="grid gap-4 md:grid-cols-2" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-line" />)}</div>}
        {!loading && error && <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">{error}</p>}
        {!loading && !error && items.length === 0 && <RecommendationEmpty profileSet={profileSet} />}
        {!loading && items.length > 0 && <RecommendationList items={items} />}
      </div>

      <p className="mt-8 text-center text-xs text-ink-muted">{t("dash.confirm")}</p>
    </div>
  );
}
