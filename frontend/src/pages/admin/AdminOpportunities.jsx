import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { Plus, Search, X, Pencil, Trash2, ShieldCheck, Archive, Filter, Link2, Loader2 } from "lucide-react";
import { api, assetUrl } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import CategoryTabs from "../../components/admin/CategoryTabs";
import { LinkStatusBadge } from "../../components/admin/LinkHealth";
import { isLinkProblem } from "../../lib/linkHealth";
import { typeOptions, typeLabels, statusLabels, deadlineInfo, formatDeadline, formatOriginal } from "../../lib/opportunityOptions";
import { typeVisuals } from "../../lib/opportunityVisuals";

// Shared style for the search box and the dropdowns
const fieldClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

const emptyFilters = { category: "", country: "", type: "", status: "", verified: "", deadline: "", link: "", complete: "" };

// Readable labels for the active-filter chips
const filterLabels = {
  category: "Category",
  country: "Country",
  type: "Type",
  status: "Status",
  verified: "Verification",
  deadline: "Deadline",
  link: "Official link",
  complete: "Completeness",
};

// Phase 1: how much of the matching information a listing has (score from the server).
function CompletenessBadge({ completeness }) {
  if (!completeness) return null;
  const { score, missing } = completeness;
  const title = missing.length ? `Missing: ${missing.map((m) => m.label).join(", ")}` : "Every matching field is filled in";
  return (
    <span title={title}>
      <Badge tone={score === 100 ? "brand" : score >= 60 ? "muted" : "warm"}>
        {score}% complete<span className="sr-only">. {title}</span>
      </Badge>
    </span>
  );
}
const linkFilterLabels = {
  problems: "Needs a look", unchecked: "Not checked yet", ok: "Works", moved: "Moved",
  unsure: "Unconfirmed", broken: "Broken", blocked: "Refused",
};

// A 44px cover thumbnail. Uses the uploaded photo when there is one, otherwise the
// same per-type icon and tint as the public cards (never a broken image).
function OpportunityThumb({ item, size = "h-11 w-11" }) {
  const visual = typeVisuals[item.type] || typeVisuals.scholarship;
  const Icon = visual.icon;
  const src = assetUrl(item.image);
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line ${visual.tint}`}>
      {src ? (
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
          onError={(e) => { e.currentTarget.style.display = "none"; }}
        />
      ) : (
        <Icon size={18} className="text-brand-text" aria-hidden="true" />
      )}
    </span>
  );
}

// Status badge with a colour that matches its meaning:
// published = brand, draft = warm, archived = muted.
function StatusBadge({ item }) {
  const tone = item.status === "published" ? "brand" : item.status === "draft" ? "warm" : "muted";
  const Icon = item.status === "archived" ? Archive : null;
  return (
    <span className="inline-flex items-center gap-1.5">
      <Badge tone={tone}>
        {Icon && <Icon size={11} aria-hidden="true" />}
        {statusLabels[item.status]}
      </Badge>
      {item.verified && <ShieldCheck size={14} role="img" aria-label="Verified" className="text-brand-text" />}
    </span>
  );
}

// One removable chip per active filter.
function FilterChip({ children, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 font-medium text-brand-text">
      {children}
      <button onClick={onRemove} aria-label={`Remove ${children} filter`} className="rounded-full p-0.5 hover:bg-brand/15">
        <X size={12} aria-hidden="true" />
      </button>
    </span>
  );
}

// Up to two category names, then "+n"
function CategoryList({ names }) {
  if (names.length === 0) return <span className="text-xs italic text-ink-muted/70">None</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {names.slice(0, 2).map((n) => <Badge key={n}>{n}</Badge>)}
      {names.length > 2 && <Badge>+{names.length - 2}</Badge>}
    </span>
  );
}

// The deadline cell: as the provider wrote it (task 11), the Bangladesh time on hover,
// "No deadline", plus a badge only when it needs attention
function Deadline({ deadline, timeZone }) {
  if (!deadline) return <span className="text-ink-muted">No deadline</span>;
  const info = deadlineInfo(deadline, undefined, timeZone);
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-ink-muted">
      <span title={`${formatDeadline(deadline)} Bangladesh time`}>{formatOriginal(deadline, timeZone)}</span>
      {info.tone !== "muted" && <Badge tone={info.tone}>{info.label}</Badge>}
    </span>
  );
}

// Edit, Publish/Unpublish and Delete. Written once, used by the table and the phone cards.
// Archived entries have no Publish button: restore them from their detail page first.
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

      {item.status !== "archived" && (
        <button
          onClick={() => onToggle(item)}
          disabled={toggling}
          className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink transition hover:bg-brand-soft disabled:opacity-50"
        >
          {toggling ? "Saving..." : published ? "Unpublish" : "Publish"}
        </button>
      )}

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

export default function AdminOpportunities() {
  const location = useLocation(); // lets us read a message sent from the form page
  const navigate = useNavigate();
  const [searchParams] = useSearchParams(); // lets dashboard links open a pre-filtered list

  const [data, setData] = useState({ opportunities: [], total: 0, page: 1, pages: 1 });
  const [facets, setFacets] = useState(null); // counts for the category tabs and country dropdown

  // Filters (seeded from the URL, e.g. /admin/opportunities?status=published)
  const [search, setSearch] = useState(""); // what is typed
  const [query, setQuery] = useState("");   // what is sent after a short pause
  const [filters, setFilters] = useState(() => ({
    category: searchParams.get("category") || "",
    country: searchParams.get("country") || "",
    type: searchParams.get("type") || "",
    status: searchParams.get("status") || "",
    verified: searchParams.get("verified") || "",
    deadline: searchParams.get("deadline") || "",
    link: searchParams.get("link") || "",
    complete: searchParams.get("complete") || "",
  }));
  const [page, setPage] = useState(1);

  // Screen states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(location.state?.notice || "");
  const [reloadKey, setReloadKey] = useState(0); // change it to reload the list

  // Row actions
  const [deleteTarget, setDeleteTarget] = useState(null);   // entry we are asking to delete
  const [publishTarget, setPublishTarget] = useState(null); // unverified entry we are asking to publish
  const [busy, setBusy] = useState(false);
  const [togglingId, setTogglingId] = useState(null);       // row whose status is saving

  // Wait 350ms after typing stops before searching
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Load the list whenever the page, the search, any filter or reloadKey changes
  useEffect(() => {
    let ignore = false;

    async function loadList() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page });
        if (query) params.set("search", query);
        // Adds category, country, type, status and verified, but only the ones that are set
        Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value); });
        const result = await api(`/admin/opportunities?${params}`);
        if (!ignore) setData(result);
      } catch (err) {
        if (!ignore) setError(err.message);
      }
      if (!ignore) setLoading(false);
    }

    loadList();
    return () => { ignore = true; };
  }, [page, query, filters, reloadKey]);

  // Load the counts for the tabs and the country dropdown (again after a delete)
  useEffect(() => {
    let ignore = false;
    api("/admin/opportunities/facets")
      .then((result) => { if (!ignore) setFacets(result); })
      .catch(() => {}); // if it fails, the list still works without tabs
    return () => { ignore = true; };
  }, [reloadKey]);

  // After showing a message that came from the form, remove it from the history entry,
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

  // Changing any filter goes back to page 1
  const changeFilter = (name, value) => {
    setFilters((f) => ({ ...f, [name]: value }));
    setPage(1);
  };

  const hasFilters = Boolean(query) || Object.values(filters).some(Boolean);
  const clearFilters = () => {
    setSearch("");
    setQuery("");
    setFilters(emptyFilters);
    setPage(1);
  };

  // Turns a category slug into its readable name
  const categoryName = (slug) => facets?.categories.find((c) => c.slug === slug)?.name || slug;
  const namesOf = (item) => (item.categories || []).map(categoryName);

  // Clicking a row opens it, except when the click was on a button or link inside it
  const openRow = (event, id) => {
    if (!event.target.closest("a, button")) navigate(`/admin/opportunities/${id}`);
  };

  // Changes only the status (our backend supports partial updates)
  const setStatus = async (item, status, message) => {
    setTogglingId(item._id);
    try {
      const result = await api(`/admin/opportunities/${item._id}`, { method: "PUT", body: { status } });
      setData((d) => ({
        ...d,
        // (the saved entry comes back without the admin-only link check, so the row keeps its own)
        opportunities: d.opportunities.map((o) => (o._id === item._id ? { ...result.opportunity, linkCheck: o.linkCheck } : o)),
      }));
      setNotice(message);
    } catch (err) {
      setError(err.message);
    }
    setTogglingId(null);
  };

  // "Check links": the server visits a batch of official links (never-checked and oldest first).
  const [linkRun, setLinkRun] = useState({ busy: false, summary: "", error: "" });
  const checkLinks = async () => {
    setLinkRun({ busy: true, summary: "", error: "" });
    try {
      const r = await api("/admin/opportunities/check-links", { method: "POST" });
      const look = r.counts.moved + r.counts.unsure;
      const broken = r.counts.broken + r.counts.blocked;
      const summary = r.checked === 0
        ? "Every official link was checked in the last 24 hours."
        : `Checked ${r.checked} link${r.checked === 1 ? "" : "s"}: ${r.counts.ok} working, ${look} to look at, ${broken} broken.` +
          (r.remaining > 0 ? ` ${r.remaining} more to check: press "Check links" again.` : "");
      setLinkRun({ busy: false, summary, error: "" });
      setReloadKey((k) => k + 1); // show the new results in the list
    } catch (err) {
      setLinkRun({ busy: false, summary: "", error: err.message });
    }
  };

  // Publishing something that was never verified asks for confirmation first
  const handleToggle = (item) => {
    if (item.status === "published") setStatus(item, "draft", "Unpublished. It is hidden from students.");
    else if (!item.verified) setPublishTarget(item);
    else setStatus(item, "published", "Published. It is now visible to students.");
  };

  const confirmPublish = async () => {
    setBusy(true);
    await setStatus(publishTarget, "published", "Published. It is now visible to students.");
    setBusy(false);
    setPublishTarget(null);
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await api(`/admin/opportunities/${deleteTarget._id}`, { method: "DELETE" });
      setNotice(`"${deleteTarget.title}" was deleted.`);
      // If that was the last row on this page, go back one page. Otherwise just reload.
      if (data.opportunities.length === 1 && page > 1) setPage(page - 1);
      else setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
    setDeleteTarget(null);
  };

  const items = data.opportunities;
  const isEmpty = !loading && items.length === 0;

  return (
    <div>
      {/* Heading + main action */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Opportunities</h1>
          <p className="text-sm text-ink-muted">
            {data.total} {data.total === 1 ? "entry" : "entries"}
            {hasFilters && " match your filters"}
          </p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={checkLinks}
            disabled={linkRun.busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition hover:bg-brand-soft disabled:opacity-60"
          >
            {linkRun.busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
            {linkRun.busy ? "Checking links…" : "Check links"}
          </button>
          <Link
            to="/admin/opportunities/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover"
          >
            <Plus size={16} aria-hidden="true" /> Add opportunity
          </Link>
        </div>
      </div>

      {/* Result of "Check links" (stays until the next run; role=status is read out politely) */}
      <div role="status">
        {linkRun.summary && (
          <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">
            {linkRun.summary}
            {filters.link !== "problems" && (
              <button onClick={() => changeFilter("link", "problems")} className="font-semibold underline">
                Show links that need a look
              </button>
            )}
          </p>
        )}
      </div>
      {linkRun.error && <p role="alert" className="mb-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{linkRun.error}</p>}

      {/* Category tabs, like the type tabs on the public Explorer */}
      <CategoryTabs facets={facets} value={filters.category} onChange={(value) => changeFilter("category", value)} />

      {/* Search + filters */}
      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto_auto_auto_auto_auto]">
        <div className="relative sm:col-span-2 lg:col-span-1">
          <label htmlFor="opp-search" className="sr-only">Search opportunities</label>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            id="opp-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, organization or country"
            className={`${fieldClass} pl-9 pr-9`}
          />
          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink">
              <X size={14} />
            </button>
          )}
        </div>

        <div>
          <label htmlFor="opp-country" className="sr-only">Filter by country</label>
          <select id="opp-country" value={filters.country} onChange={(e) => changeFilter("country", e.target.value)} className={fieldClass}>
            <option value="">All countries</option>
            {facets?.countries.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.count})</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="opp-type" className="sr-only">Filter by type</label>
          <select id="opp-type" value={filters.type} onChange={(e) => changeFilter("type", e.target.value)} className={fieldClass}>
            <option value="">All types</option>
            {typeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="opp-status" className="sr-only">Filter by status</label>
          <select id="opp-status" value={filters.status} onChange={(e) => changeFilter("status", e.target.value)} className={fieldClass}>
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div>
          <label htmlFor="opp-deadline" className="sr-only">Filter by deadline</label>
          <select id="opp-deadline" value={filters.deadline} onChange={(e) => changeFilter("deadline", e.target.value)} className={fieldClass}>
            <option value="">Any deadline</option>
            <option value="soon">Closing in 30 days</option>
            <option value="overdue">Overdue</option>
            <option value="noddl">No deadline</option>
          </select>
        </div>

        <div>
          <label htmlFor="opp-verified" className="sr-only">Filter by verification</label>
          <select id="opp-verified" value={filters.verified} onChange={(e) => changeFilter("verified", e.target.value)} className={fieldClass}>
            <option value="">Verified or not</option>
            <option value="true">Verified</option>
            <option value="false">Not verified</option>
          </select>
        </div>

        <div>
          <label htmlFor="opp-link" className="sr-only">Filter by official link</label>
          <select id="opp-link" value={filters.link} onChange={(e) => changeFilter("link", e.target.value)} className={fieldClass}>
            <option value="">Any link status</option>
            {Object.entries(linkFilterLabels).map(([value, label]) => <option key={value} value={value}>Link: {label}</option>)}
          </select>
        </div>

        <div>
          <label htmlFor="opp-complete" className="sr-only">Filter by completeness</label>
          <select id="opp-complete" value={filters.complete} onChange={(e) => changeFilter("complete", e.target.value)} className={fieldClass}>
            <option value="">Any completeness</option>
            <option value="no">Incomplete listings</option>
          </select>
        </div>
      </div>

      {/* Active filters, each removable without hunting through the dropdowns */}
      {hasFilters && (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-ink-muted">
            <Filter size={13} aria-hidden="true" /> Active:
          </span>
          {query && (
            <FilterChip onRemove={() => { setSearch(""); setQuery(""); setPage(1); }}>
              {`“${query}”`}
            </FilterChip>
          )}
          {Object.entries(filters).filter(([, value]) => value).map(([key, value]) => (
            // One plain string (not several pieces), so the "Remove ... filter" button reads correctly
            <FilterChip key={key} onRemove={() => changeFilter(key, "")}>
              {`${filterLabels[key]}: ${key === "category"
                ? categoryName(value)
                : key === "type"
                  ? typeLabels[value] || value
                  : key === "status"
                    ? statusLabels[value] || value
                    : key === "deadline"
                      ? { soon: "Closing in 30 days", overdue: "Overdue", noddl: "No deadline" }[value] || value
                      : key === "verified"
                        ? (value === "true" ? "Verified" : "Not verified")
                        : key === "link"
                          ? linkFilterLabels[value] || value
                          : key === "complete"
                            ? "Incomplete listings"
                            : value}`}
            </FilterChip>
          ))}
          <button onClick={clearFilters} className="font-semibold text-brand-text hover:underline">
            Clear all
          </button>
        </div>
      )}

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
                  <th className="px-4 py-2.5 font-medium">Deadline</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((o) => (
                  <tr key={o._id} className="cursor-pointer hover:bg-page/60" onClick={(e) => openRow(e, o._id)}>
                    <td className="max-w-md px-4 py-3">
                      <div className="flex items-center gap-3">
                        <OpportunityThumb item={o} />
                        <div className="min-w-0">
                          <Link to={`/admin/opportunities/${o._id}`} className="block truncate font-medium text-ink hover:text-brand-text hover:underline">
                            {o.title}
                          </Link>
                          <p className="truncate text-xs text-ink-muted">
                            {[typeLabels[o.type], o.organization, o.country].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3"><Deadline deadline={o.deadline} timeZone={o.deadlineTimeZone} /></td>
                    <td className="px-4 py-3">
                      <StatusBadge item={o} />
                      {isLinkProblem(o.linkCheck) && <div className="mt-1"><LinkStatusBadge linkCheck={o.linkCheck} /></div>}
                      <div className="mt-1"><CompletenessBadge completeness={o.completeness} /></div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <RowActions item={o} toggling={togglingId === o._id} onToggle={handleToggle} onDelete={setDeleteTarget} />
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
              <li
                key={o._id}
                className="cursor-pointer rounded-xl border border-line bg-surface p-3"
                onClick={(e) => openRow(e, o._id)}
              >
                <div className="flex items-start gap-3">
                  <OpportunityThumb item={o} size="h-14 w-14" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/admin/opportunities/${o._id}`} className="block font-medium text-ink hover:text-brand-text hover:underline">
                      {o.title}
                    </Link>
                    <p className="text-xs text-ink-muted">
                      {[typeLabels[o.type], o.organization, o.country].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <StatusBadge item={o} />
                  {isLinkProblem(o.linkCheck) && <LinkStatusBadge linkCheck={o.linkCheck} />}
                  <CompletenessBadge completeness={o.completeness} />
                  <Deadline deadline={o.deadline} timeZone={o.deadlineTimeZone} />
                </div>
                <div className="mt-2"><CategoryList names={namesOf(o)} /></div>
                <div className="mt-3 border-t border-line pt-3">
                  <RowActions item={o} toggling={togglingId === o._id} onToggle={handleToggle} onDelete={setDeleteTarget} />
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

      {/* Publish confirmation (only for entries that are not verified) */}
      <ConfirmDialog
        open={!!publishTarget}
        busy={busy}
        title="Publish without verification?"
        message={`"${publishTarget?.title}" is not marked as verified. Students will see it, so check the official page first.`}
        confirmLabel="Publish anyway"
        onConfirm={confirmPublish}
        onCancel={() => setPublishTarget(null)}
      />

      {/* Delete confirmation */}
      <ConfirmDialog
        open={!!deleteTarget}
        busy={busy}
        danger
        title="Delete this opportunity?"
        message={`"${deleteTarget?.title}" will be permanently removed. If you only want to hide it from students, use Unpublish or Archive instead.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}