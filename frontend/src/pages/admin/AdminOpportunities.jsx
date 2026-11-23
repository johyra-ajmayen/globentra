import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Plus, Search, X, Pencil, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import { typeOptions, typeLabels, formatDate, isClosed } from "../../lib/opportunityOptions";

// Shared style for the search box and the dropdowns
const fieldClass =
  "rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

// The three buttons at the end of each row: Edit, Publish/Unpublish, Delete.
// Written once and used by both the table and the phone cards.
function RowActions({ item, toggling, onToggle, onDelete }) {
  const published = item.status === "published";
  return (
    <div className="flex items-center gap-1.5">
      <Link
        to={`/admin/opportunities/${item._id}/edit`}
        aria-label={`Edit ${item.title}`}
        title="Edit"
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-muted transition hover:bg-brand-soft hover:text-brand-text"
      >
        <Pencil size={15} aria-hidden="true" />
      </Link>

      <button
        onClick={() => onToggle(item)}
        disabled={toggling}
        className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink transition hover:bg-brand-soft disabled:opacity-50"
      >
        {toggling ? "Saving..." : published ? "Unpublish" : "Publish"}
      </button>

      <button
        onClick={() => onDelete(item)}
        aria-label={`Delete ${item.title}`}
        title="Delete"
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-danger-text/40 text-danger-text transition hover:bg-danger-bg"
      >
        <Trash2 size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

// The deadline cell: a date, "No deadline", or a "Closed" badge
function Deadline({ deadline }) {
  if (!deadline) return <span className="text-ink-muted">No deadline</span>;
  return (
    <span className="inline-flex items-center gap-2 text-ink-muted">
      {formatDate(deadline)}
      {isClosed(deadline) && <Badge tone="danger">Closed</Badge>}
    </span>
  );
}

export default function AdminOpportunities() {
      const location = useLocation(); // lets us read a message sent from the form page
  const navigate = useNavigate();
  const [data, setData] = useState({ opportunities: [], total: 0, page: 1, pages: 1 });

  // Filters
  const [search, setSearch] = useState(""); // what is typed
  const [query, setQuery] = useState("");   // what is sent after a short pause
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  // Screen states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
    const [notice, setNotice] = useState(location.state?.notice || "");
  const [reloadKey, setReloadKey] = useState(0); // change it to reload the list

  // Row actions
  const [target, setTarget] = useState(null);     // opportunity we are asking to delete
  const [busy, setBusy] = useState(false);        // delete is saving
  const [togglingId, setTogglingId] = useState(null); // row whose publish state is saving

  // Same debounce idea as the Users page: wait 350ms after typing stops
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Load the list whenever the page, the search, a filter or reloadKey changes
  useEffect(() => {
    let ignore = false;

    async function loadList() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page });
        if (query) params.set("search", query);
        if (typeFilter) params.set("type", typeFilter);
        if (statusFilter) params.set("status", statusFilter);
        const result = await api(`/admin/opportunities?${params}`);
        if (!ignore) setData(result);
      } catch (err) {
        if (!ignore) setError(err.message);
      }
      if (!ignore) setLoading(false);
    }

    loadList();
    return () => { ignore = true; };
  }, [page, query, typeFilter, statusFilter, reloadKey]);
    // After showing a message that came from the form, remove it from the browser history entry,
  // so refreshing the page does not show the same message again
  useEffect(() => {
    if (location.state?.notice) navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Success message fades after 3.5 seconds
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  // Changing a filter always goes back to page 1
  const changeType = (value) => { setTypeFilter(value); setPage(1); };
  const changeStatus = (value) => { setStatusFilter(value); setPage(1); };

  const hasFilters = Boolean(query || typeFilter || statusFilter);
  const clearFilters = () => {
    setSearch(""); setQuery(""); setTypeFilter(""); setStatusFilter(""); setPage(1);
  };

  // Publish / Unpublish: reuse the update endpoint with the same data and a flipped status
  const handleToggle = async (item) => {
    const nextStatus = item.status === "published" ? "draft" : "published";
    setTogglingId(item._id);
    try {
      const result = await api(`/admin/opportunities/${item._id}`, {
        method: "PUT",
        body: { ...item, status: nextStatus },
      });
      // Replace just this row in the list
      setData((d) => ({
        ...d,
        opportunities: d.opportunities.map((o) => (o._id === item._id ? result.opportunity : o)),
      }));
      setNotice(nextStatus === "published" ? "Published. It is now visible to students." : "Unpublished. It is hidden from students.");
    } catch (err) {
      setError(err.message);
    }
    setTogglingId(null);
  };

  // The admin confirmed the delete
  const handleDelete = async () => {
    setBusy(true);
    try {
      await api(`/admin/opportunities/${target._id}`, { method: "DELETE" });
      setNotice(`"${target.title}" was deleted.`);
      // If that was the last row on this page, go back one page. Otherwise just reload.
      if (data.opportunities.length === 1 && page > 1) setPage(page - 1);
      else setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
    setTarget(null);
  };

  // TEMPORARY return. We replace this with the real design in Step 34
    const items = data.opportunities;
  const isEmpty = !loading && items.length === 0;

  return (
    <div>
      {/* Heading + main action */}
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Opportunities</h1>
          <p className="text-sm text-ink-muted">
            {data.total} {data.total === 1 ? "entry" : "entries"}
            {hasFilters && " match your filters"}
          </p>
        </div>
        <Link
          to="/admin/opportunities/new"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover"
        >
          <Plus size={16} aria-hidden="true" /> Add opportunity
        </Link>
      </div>

      {/* Search + filters */}
      <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <div className="relative">
          <label htmlFor="opp-search" className="sr-only">Search opportunities</label>
          <Search size={16} aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            id="opp-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, organization or country"
            className={`${fieldClass} w-full pl-9 pr-9`}
          />
          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink">
              <X size={14} />
            </button>
          )}
        </div>

        <div>
          <label htmlFor="opp-type" className="sr-only">Filter by type</label>
          <select id="opp-type" value={typeFilter} onChange={(e) => changeType(e.target.value)} className={`${fieldClass} w-full`}>
            <option value="">All types</option>
            {typeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="opp-status" className="sr-only">Filter by status</label>
          <select id="opp-status" value={statusFilter} onChange={(e) => changeStatus(e.target.value)} className={`${fieldClass} w-full`}>
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </div>

      {/* Messages */}
      {notice && (
        <p role="status" className="mb-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">{notice}</p>
      )}
      {error && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{error}</span>
          <button onClick={() => { setError(""); setReloadKey((k) => k + 1); }} className="font-semibold underline">Try again</button>
        </div>
      )}

      {/* First load: grey placeholder rows */}
      {loading && items.length === 0 && (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-line" />
          ))}
        </div>
      )}

      {/* Empty state: different message depending on whether filters are active */}
      {isEmpty && (
        <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
          <p className="font-medium text-ink">
            {hasFilters ? "No opportunities match your filters" : "No opportunities yet"}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {hasFilters ? "Try different keywords or clear the filters." : "Add the first scholarship, university or destination."}
          </p>
          {hasFilters ? (
            <button onClick={clearFilters} className="mt-3 text-sm font-medium text-brand-text hover:underline">
              Clear filters
            </button>
          ) : (
            <Link to="/admin/opportunities/new" className="mt-3 inline-block text-sm font-medium text-brand-text hover:underline">
              Add opportunity →
            </Link>
          )}
        </div>
      )}

      {items.length > 0 && (
        <div className={loading ? "opacity-60 transition" : "transition"}>

          {/* TABLE: tablets and larger */}
          <div className="hidden overflow-hidden rounded-xl border border-line bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-page text-xs uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Opportunity</th>
                  <th className="px-4 py-2.5 font-medium">Type</th>
                  <th className="px-4 py-2.5 font-medium">Deadline</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((o) => (
                  <tr key={o._id} className="hover:bg-page/60">
                    <td className="max-w-xs px-4 py-3">
                      <p className="truncate font-medium text-ink">{o.title}</p>
                      <p className="truncate text-xs text-ink-muted">
                        {[o.organization, o.country].filter(Boolean).join(" · ")}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">{typeLabels[o.type]}</td>
                    <td className="px-4 py-3"><Deadline deadline={o.deadline} /></td>
                    <td className="px-4 py-3">
                      <Badge tone={o.status === "published" ? "brand" : "muted"}>
                        {o.status === "published" ? "Published" : "Draft"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <RowActions item={o} toggling={togglingId === o._id} onToggle={handleToggle} onDelete={setTarget} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* CARDS: phones */}
          <ul className="space-y-2 md:hidden">
            {items.map((o) => (
              <li key={o._id} className="rounded-xl border border-line bg-surface p-3">
                <p className="font-medium text-ink">{o.title}</p>
                <p className="text-xs text-ink-muted">
                  {[o.organization, o.country].filter(Boolean).join(" · ")}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <Badge tone={o.status === "published" ? "brand" : "muted"}>
                    {o.status === "published" ? "Published" : "Draft"}
                  </Badge>
                  <span className="text-ink-muted">{typeLabels[o.type]}</span>
                  <Deadline deadline={o.deadline} />
                </div>
                <div className="mt-3 border-t border-line pt-3">
                  <RowActions item={o} toggling={togglingId === o._id} onToggle={handleToggle} onDelete={setTarget} />
                </div>
              </li>
            ))}
          </ul>

          {/* Pagination */}
          <div className="mt-4 flex items-center justify-between text-sm">
            <p className="text-ink-muted">Page {data.page} of {data.pages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => p - 1)} disabled={page <= 1 || loading}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium text-ink hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50">
                Previous
              </button>
              <button onClick={() => setPage((p) => p + 1)} disabled={page >= data.pages || loading}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium text-ink hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50">
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!target}
        busy={busy}
        danger
        title="Delete this opportunity?"
        message={`"${target?.title}" will be permanently removed. If you only want to hide it from students, use Unpublish instead.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}