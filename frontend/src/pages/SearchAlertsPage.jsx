import { useEffect, useState } from "react";
import { Link } from "react-router";
import { BellRing, BellOff, Pencil, Search, Trash2 } from "lucide-react";
import { api } from "../lib/api";
import ConfirmDialog from "../components/ConfirmDialog";
import { typeLabels, degreeLabels, fundingLabels } from "../lib/opportunityOptions";

// Search alerts (Module 20): the searches a student saved on the Explorer. When an admin
// publishes a matching, still-open opportunity, the student gets a notification (and an email,
// unless they turned emails off). Here they can run, rename, pause or delete each search.

const formatDay = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// The filters as readable chips, e.g. ["Fully funded", "Master's", "Germany"].
function filterChips(filters = {}) {
  return [
    filters.search && `“${filters.search}”`,
    filters.type && (typeLabels[filters.type] || filters.type),
    filters.country,
    filters.degree && (degreeLabels[filters.degree] || filters.degree),
    filters.funding && (fundingLabels[filters.funding] || filters.funding),
    filters.category && (filters.category === "none" ? "No category" : `Category: ${filters.category}`),
    filters.subject && `Subject: ${filters.subject}`,
    filters.ielts != null && `IELTS ${Number(filters.ielts).toFixed(1)} or lower`,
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
    if (!name.trim()) { setError("Please give the search a name"); return; }
    save({ name: name.trim() });
  };

  return (
    <li className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {renaming ? (
            <form onSubmit={handleRename} className="flex flex-wrap items-center gap-2">
              <label htmlFor={nameId} className="sr-only">Search name</label>
              <input
                id={nameId}
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
                autoFocus
                className="min-w-0 flex-1 rounded-lg border border-line bg-page px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40"
              />
              <button type="submit" disabled={busy} className="rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
                Save
              </button>
              <button type="button" onClick={() => { setRenaming(false); setName(search.name); setError(""); }}
                className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink hover:bg-brand-soft">
                Cancel
              </button>
            </form>
          ) : (
            <h3 className="font-sans text-base font-semibold text-ink">{search.name}</h3>
          )}
          <ul aria-label="Filters" className="mt-2 flex flex-wrap gap-1.5 text-xs">
            {filterChips(search.filters).map((chip) => (
              <li key={chip} className="rounded-full bg-brand-soft px-2.5 py-1 font-medium text-brand-text">{chip}</li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-ink-muted">
            Saved {formatDay(search.createdAt)}
            {search.lastMatchedAt ? ` · Last new match ${formatDay(search.lastMatchedAt)}` : " · No new matches yet"}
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
            ? <><BellRing size={14} aria-hidden="true" className="text-brand-text" /> Alerts on</>
            : <><BellOff size={14} aria-hidden="true" className="text-ink-muted" /> Alerts paused</>}
        </label>
      </div>

      {error && <p role="alert" className="mt-2 text-sm text-danger-text">{error}</p>}

      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <Link to={explorerLink(search.filters)} aria-label={`Show open matches for ${search.name}`} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 font-semibold text-white hover:bg-brand-hover">
          <Search size={14} aria-hidden="true" /> Show open matches
        </Link>
        {!renaming && (
          <button type="button" onClick={() => setRenaming(true)} aria-label={`Rename ${search.name}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-medium text-ink hover:bg-brand-soft">
            <Pencil size={14} aria-hidden="true" /> Rename
          </button>
        )}
        <button type="button" onClick={() => onDelete(search)} aria-label={`Delete ${search.name}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-medium text-danger-text hover:bg-danger-bg">
          <Trash2 size={14} aria-hidden="true" /> Delete
        </button>
      </div>
    </li>
  );
}

export default function SearchAlertsPage() {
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
      <h1 className="text-3xl font-semibold text-ink">Search alerts</h1>
      <p className="mt-1 text-sm text-ink-muted">
        {loading ? "Loading..." : `${searches.length} of ${max} saved searches`}. When a new opportunity that matches
        one of your searches is published, we'll let you know here and by email.
      </p>

      {(result.error && !loading) && (
        <div role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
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
          <p className="mt-3 font-medium text-ink">No saved searches yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">
            On the Explorer, choose filters such as country, degree level or funding, then press
            “Save this search &amp; get alerts”.
          </p>
          <Link to="/opportunities" className="mt-4 inline-block rounded-full bg-brand px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
            Explore opportunities
          </Link>
        </div>
      )}

      {!loading && searches.length > 0 && (
        <>
          <h2 className="sr-only">Your saved searches</h2>
          <ul className="mt-6 space-y-3">
            {searches.map((search) => (
              <SearchCard key={search._id} search={search} onChanged={replaceOne} onDelete={setToDelete} />
            ))}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this saved search?"
        message={toDelete ? `"${toDelete.name}" will be removed and you will get no more alerts for it.` : ""}
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
