import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Bookmark } from "lucide-react";
import { api } from "../lib/api";
import { useSaved } from "../context/SavedContext";
import OpportunityCard from "../components/OpportunityCard";
import { useLanguage } from "../context/LanguageContext";

export default function SavedPage() {
  const { ready, isSaved } = useSaved();
  const { t, n } = useLanguage();
  const [reloadKey, setReloadKey] = useState(0);

  // The answer remembers which request it belongs to, so "loading" needs no manual switch
  const [result, setResult] = useState({ key: null, items: [], error: "" });
  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/saved")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, items: data.opportunities, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, items: [], error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  // When the student removes a bookmark here, the card disappears at once
  const items = ready ? result.items.filter((item) => isSaved(item._id)) : result.items;

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <h1 className="text-3xl font-semibold text-ink">{t("saved.title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">
        {loading ? t("common.loading") : t("saved.count", { count: n(items.length) })}. {t("saved.tagline")}
      </p>

      {result.error && !loading && (
        <div role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}

      {loading && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-48 animate-pulse rounded-2xl bg-line" />)}
        </div>
      )}

      {/* Empty state: explains what saving does and points to the Explorer */}
      {!loading && !result.error && items.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <Bookmark size={28} className="mx-auto text-brand-text" aria-hidden="true" />
          <p className="mt-3 font-medium text-ink">{t("saved.emptyTitle")}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
            {t("saved.emptyText")}
          </p>
          <Link to="/opportunities" className="mt-4 inline-block rounded-full bg-brand px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
            {t("common.browse")}
          </Link>
        </div>
      )}

      {/* Heard by screen readers only: gives the cards (h3) a section heading */}
      {!loading && items.length > 0 && <h2 className="sr-only">{t("saved.listHeading")}</h2>}
      {!loading && items.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => <OpportunityCard key={item._id} item={item} />)}
        </div>
      )}
    </div>
  );
}