import { useEffect, useState } from "react";
import { Link } from "react-router";
import { BellRing, Bookmark, CalendarClock, CircleCheck, Compass, Hourglass } from "lucide-react";
import { api } from "../lib/api";
import { useSaved } from "../context/SavedContext";
import OpportunityCard from "../components/OpportunityCard";
import { useLanguage } from "../context/LanguageContext";

// "Saved opportunities": the student's shortlist, with quick counts, filters (closing soon,
// still open, closed) and a choice of order (deadline or when it was saved).

const DAY = 24 * 60 * 60 * 1000;
const SOON_DAYS = 30;

// "soon" = closes within 30 days, "open" = later or no fixed deadline, "closed" = passed.
function stateOf(item, now) {
  if (!item.deadline) return "open";
  const left = new Date(item.deadline).getTime() - now;
  if (left <= 0) return "closed";
  return left <= SOON_DAYS * DAY ? "soon" : "open";
}

const FILTERS = ["all", "soon", "open", "closed"];

function CountTile({ icon: Icon, value, label, tone }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <span>
        <span className="block text-2xl font-semibold tabular-nums text-ink">{value}</span>
        <span className="block text-xs text-ink-muted">{label}</span>
      </span>
    </div>
  );
}

export default function SavedPage() {
  const { ready, isSaved } = useSaved();
  const { t, n } = useLanguage();
  const [now] = useState(() => Date.now());
  const [reloadKey, setReloadKey] = useState(0);
  const [filter, setFilter] = useState("all");
  const [order, setOrder] = useState("deadline");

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
  const counts = { all: items.length, soon: 0, open: 0, closed: 0 };
  for (const item of items) counts[stateOf(item, now)] += 1;

  // Order by deadline: open ones soonest first, then those without a fixed deadline, then closed.
  const deadlineTime = (item) => {
    if (!item.deadline) return 1e15;
    const time = new Date(item.deadline).getTime();
    return time <= now ? 2e15 + time : time;
  };
  const shown = items
    .filter((item) => filter === "all" || stateOf(item, now) === filter)
    .sort((a, b) => (order === "saved"
      ? new Date(b.savedAt || 0) - new Date(a.savedAt || 0)
      : deadlineTime(a) - deadlineTime(b)));

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#5B3E96] p-6 text-white shadow-lg shadow-brand/20 sm:p-8">
        <div aria-hidden="true" className="absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-widest text-white/80">
              <Bookmark size={15} aria-hidden="true" /> {loading ? t("common.loading") : t("saved.count", { count: n(items.length) })}
            </p>
            <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t("saved.title")}</h1>
            <p className="mt-2 text-sm text-white/85">{t("saved.tagline")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/opportunities" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#5B3E96] transition hover:bg-white/90">
              <Compass size={16} aria-hidden="true" /> {t("saved.findMore")}
            </Link>
            <Link to="/alerts" className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/25">
              <BellRing size={16} aria-hidden="true" /> {t("user.alerts")}
            </Link>
          </div>
        </div>
      </section>

      {result.error && !loading && (
        <div role="alert" className="mt-6 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}

      {loading && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-48 animate-pulse rounded-2xl bg-line" />)}
        </div>
      )}

      {/* Empty state: explains what saving does, in three steps, and points to the Explorer */}
      {!loading && !result.error && items.length === 0 && (
        <div className="animate-fade-in mt-6 rounded-2xl border border-line bg-surface p-6 text-center sm:p-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
            <Bookmark size={26} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl font-semibold text-ink">{t("saved.emptyTitle")}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">{t("saved.emptyText")}</p>
          <ol className="mx-auto mt-6 grid max-w-2xl gap-3 text-left sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <li key={i} className="flex items-start gap-3 rounded-xl bg-page p-3 text-sm text-ink">
                <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{n(i)}</span>
                {t(`saved.step${i}`)}
              </li>
            ))}
          </ol>
          <Link to="/opportunities" className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover">
            <Compass size={16} aria-hidden="true" /> {t("common.browse")}
          </Link>
        </div>
      )}

      {!loading && items.length > 0 && (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <CountTile icon={Hourglass} value={n(counts.soon)} label={t("saved.tileSoon")} tone="bg-warm text-[#282333]" />
            <CountTile icon={CircleCheck} value={n(counts.open)} label={t("saved.tileOpen")} tone="bg-brand-soft text-brand-text" />
            <CountTile icon={CalendarClock} value={n(counts.closed)} label={t("saved.tileClosed")} tone="bg-line text-ink-muted" />
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label={t("saved.filter")} className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${filter === f ? "bg-brand text-white" : "border border-line bg-surface text-ink hover:border-brand-text"}`}
                >
                  {t(`saved.f.${f}`)} <span className="tabular-nums opacity-80">({n(counts[f])})</span>
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-sm text-ink-muted">
              {t("saved.sortBy")}
              <select value={order} onChange={(e) => setOrder(e.target.value)} className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm text-ink">
                <option value="deadline">{t("saved.sortDeadline")}</option>
                <option value="saved">{t("saved.sortSaved")}</option>
              </select>
            </label>
          </div>

          {/* Heard by screen readers only: gives the cards (h3) a section heading */}
          <h2 className="sr-only">{t("saved.listHeading")}</h2>
          {shown.length ? (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((item) => <OpportunityCard key={item._id} item={item} />)}
            </div>
          ) : (
            <p className="mt-5 rounded-xl border border-dashed border-line bg-surface px-4 py-8 text-center text-sm text-ink-muted">
              {t("saved.noneInFilter")}{" "}
              <button type="button" onClick={() => setFilter("all")} className="font-semibold text-brand-text hover:underline">{t("saved.showAll")}</button>
            </p>
          )}
        </>
      )}
    </div>
  );
}
