import { useEffect, useState } from "react";
import { Link } from "react-router";
import { BellRing, BellOff, Pencil, Search, Trash2 } from "lucide-react";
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
    <li className="rounded-2xl border border-line bg-surface p-5">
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
        <label className="flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm text-ink">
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
    <div className="mx-auto max-w-4xl px-6 py-8">
      <h1 className="text-3xl font-semibold text-ink">{t("alerts.title")}</h1>
      <p className="mt-1 text-sm text-ink-muted">
        {loading ? t("common.loading") : t("alerts.count", { count: n(searches.length), max: n(max) })}. {t("alerts.intro")}
      </p>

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
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <BellRing size={28} className="mx-auto text-brand-text" aria-hidden="true" />
          <p className="mt-3 font-medium text-ink">{t("alerts.emptyTitle")}</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
            {t("alerts.emptyText")}
          </p>
          <Link to="/opportunities" className="mt-4 inline-block rounded-full bg-brand px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
            {t("hero.primary")}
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
