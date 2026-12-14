import { useEffect, useState } from "react";
import { Link } from "react-router";
import { BellRing, BellOff, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import ConfirmDialog from "../components/ConfirmDialog";
import { useLanguage } from "../context/LanguageContext";

// Search alerts (Module 20): the searches a student saved on the Explorer. When an admin
// publishes a matching, still-open opportunity, the student gets a notification (and an email,
// unless they turned emails off). Here they can run, rename, pause or delete each search.

// The filters as readable chips, e.g. ["Fully funded", "Master's", "Germany"], in the chosen language.
function filterChips(filters = {}, { t, n, country }) {
  return [
    filters.search && `“${filters.search}”`,
    filters.type && t(`type.${filters.type}`),
    filters.country && country(filters.country),
    filters.degree && t(`degree.${filters.degree}`),
    filters.funding && t(`funding.${filters.funding}`),
    filters.category && (filters.category === "none" ? t("alerts.noCategory") : t("alerts.category", { category: filters.category })),
    filters.subject && t("explore.chipSubject", { subject: filters.subject }),
    filters.ielts != null && t("explore.chipIelts", { score: n(Number(filters.ielts), { minimumFractionDigits: 1 }) }),
  ].filter(Boolean);
}

// The Explorer address for a saved search (always "still open", like the alerts).
function explorerLink(filters = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== null && value !== undefined && value !== "") query.set(key, String(value));
  }
  query.set("open", "1");
  return `/opportunities?${query}`;
}

function SearchCard({ search, onChanged, onDelete }) {
  const lang = useLanguage();
  const { t, date } = lang;
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(search.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const nameId = `search-name-${search._id}`;

  async function save(changes) {
    setBusy(true);
    setError("");
    try {
      const data = await api(`/saved-searches/${search._id}`, { method: "PATCH", body: changes });
      onChanged(data.search);
      setRenaming(false);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  const handleRename = (e) => {
    e.preventDefault();
    if (!name.trim()) { setError(t("alerts.nameRequired")); return; }
    save({ name: name.trim() });
  };

  return (
    <li className={`animate-fade-in rounded-2xl border border-l-4 border-line bg-surface p-5 transition ${search.alertsEnabled ? "border-l-brand" : "border-l-ink-muted/40"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {renaming ? (
            <form onSubmit={handleRename} className="flex flex-wrap items-center gap-2">
              <label htmlFor={nameId} className="sr-only">{t("alerts.nameLabel")}</label>
              <input
                id={nameId}
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
                autoFocus
                className="min-w-0 flex-1 rounded-lg border border-line bg-page px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40"
              />
              <button type="submit" disabled={busy} className="rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
                {t("common.save")}
              </button>
              <button type="button" onClick={() => { setRenaming(false); setName(search.name); setError(""); }}
                className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-brand-soft">
                {t("common.cancel")}
              </button>
            </form>
          ) : (
            <h3 className="font-sans text-base font-semibold text-ink">{search.name}</h3>
          )}
          <ul aria-label={t("alerts.filters")} className="mt-2 flex flex-wrap gap-1.5 text-xs">
            {filterChips(search.filters, lang).map((chip) => (
              <li key={chip} className="rounded-full bg-brand-soft px-2.5 py-1 font-medium text-brand-text">{chip}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-muted">
            {t("alerts.saved", { date: date(search.createdAt) })}
            {search.lastMatchedAt ? t("alerts.lastMatch", { date: date(search.lastMatchedAt) }) : t("alerts.noMatches")}
          </p>
        </div>

        {/* Alerts on/off: a real checkbox, so keyboards and screen readers know its state */}
        <label className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition ${search.alertsEnabled ? "border-brand-text/40 bg-brand-soft text-brand-text" : "border-line text-ink-muted"}`}>
          <input
            type="checkbox"
            checked={search.alertsEnabled}
            disabled={busy}
            onChange={(e) => save({ alertsEnabled: e.target.checked })}
            className="h-4 w-4 accent-brand"
          />
          {search.alertsEnabled
            ? <><BellRing size={14} aria-hidden="true" className="text-brand-text" /> {t("alerts.on")}</>
            : <><BellOff size={14} aria-hidden="true" className="text-ink-muted" /> {t("alerts.paused")}</>}
        </label>
      </div>

      {error && <p role="alert" className="mt-2 text-sm text-danger-text">{error}</p>}

      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <Link to={explorerLink(search.filters)} aria-label={t("alerts.showMatchesFor", { name: search.name })} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 font-semibold text-white hover:bg-brand-hover">
          <Search size={14} aria-hidden="true" /> {t("alerts.showMatches")}
        </Link>
        {!renaming && (
          <button type="button" onClick={() => setRenaming(true)} aria-label={t("alerts.renameName", { name: search.name })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-medium text-ink hover:bg-brand-soft">
            <Pencil size={14} aria-hidden="true" /> {t("alerts.rename")}
          </button>
        )}
        <button type="button" onClick={() => onDelete(search)} aria-label={t("alerts.deleteName", { name: search.name })}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-medium text-danger-text hover:bg-danger-bg">
          <Trash2 size={14} aria-hidden="true" /> {t("common.delete")}
        </button>
      </div>
    </li>
  );
}

export default function SearchAlertsPage() {
  const { t, n } = useLanguage();
  const [reloadKey, setReloadKey] = useState(0);
  // The answer remembers which request it belongs to, so "loading" needs no manual switch
  const [result, setResult] = useState({ key: null, searches: [], max: 10, error: "" });
  const loading = result.key !== reloadKey;
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let ignore = false;
    api("/saved-searches")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, searches: data.searches, max: data.max, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, searches: [], max: 10, error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  const replaceOne = (updated) =>
    setResult((r) => ({ ...r, searches: r.searches.map((s) => (s._id === updated._id ? updated : s)) }));

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError("");
    try {
      await api(`/saved-searches/${toDelete._id}`, { method: "DELETE" });
      setResult((r) => ({ ...r, searches: r.searches.filter((s) => s._id !== toDelete._id) }));
      setToDelete(null);
    } catch (err) {
      setDeleteError(err.message);
      setToDelete(null);
    }
    setDeleting(false);
  }

  const { searches, max } = result;

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#5B3E96] p-6 text-white shadow-lg shadow-brand/20 sm:p-8">
        <div aria-hidden="true" className="absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
        <div className="relative">
          <p className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-widest text-white/80">
            <BellRing size={15} aria-hidden="true" /> {t("alerts.eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t("alerts.title")}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85">{t("alerts.intro")}</p>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <div className="min-w-48 flex-1 sm:max-w-xs">
              <p className="text-xs font-semibold text-white/90">
                {loading ? t("common.loading") : t("alerts.count", { count: n(searches.length), max: n(max) })}
              </p>
              <span aria-hidden="true" className="mt-1.5 block h-2 overflow-hidden rounded-full bg-white/20">
                <span className="block h-full rounded-full bg-white transition-all" style={{ width: `${loading ? 0 : Math.min(100, Math.round((searches.length / max) * 100))}%` }} />
              </span>
            </div>
            <Link to="/opportunities" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#5B3E96] transition hover:bg-white/90">
              <Plus size={16} aria-hidden="true" /> {t("alerts.newSearch")}
            </Link>
          </div>
        </div>
      </section>

      {(result.error && !loading) && (
        <div role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}
      {deleteError && <p role="alert" className="mt-4 text-sm text-danger-text">{deleteError}</p>}

      {loading && (
        <div className="mt-6 space-y-3">
          {Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-36 animate-pulse rounded-2xl bg-line" />)}
        </div>
      )}

      {/* Empty state: explains how to create an alert */}
      {!loading && !result.error && searches.length === 0 && (
        <div className="animate-fade-in mt-6 rounded-2xl border border-line bg-surface p-6 text-center sm:p-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
            <BellRing size={26} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl font-semibold text-ink">{t("alerts.emptyTitle")}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">{t("alerts.emptyText")}</p>
          <ol className="mx-auto mt-6 grid max-w-2xl gap-3 text-left sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <li key={i} className="flex items-start gap-3 rounded-xl bg-page p-3 text-sm text-ink">
                <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{n(i)}</span>
                {t(`alerts.step${i}`)}
              </li>
            ))}
          </ol>
          <Link to="/opportunities" className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover">
            <Search size={16} aria-hidden="true" /> {t("services.studentsCta")}
          </Link>
        </div>
      )}

      {!loading && searches.length > 0 && (
        <>
          <h2 className="sr-only">{t("alerts.listHeading")}</h2>
          <ul className="mt-6 space-y-3">
            {searches.map((search) => (
              <SearchCard key={search._id} search={search} onChanged={replaceOne} onDelete={setToDelete} />
            ))}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={t("alerts.deleteTitle")}
        message={toDelete ? t("alerts.deleteText", { name: toDelete.name }) : ""}
        confirmLabel={t("common.delete")}
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
