import { useEffect, useState } from "react";
import { ChevronDown, ChevronUp, History, Search, X } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";

const TYPE_LABELS = {
  user: "User", opportunity: "Opportunity", category: "Category", homepage: "Homepage", template: "Template",
  guidance: "FAQ / guide", "country-guide": "Country guide", community: "Community", "document-request": "Review", price: "Price", order: "Order", site: "Site info", contact: "Message",
};
const FILTERS = ["", "opportunity", "document-request", "order", "price", "user", "template", "category", "guidance", "country-guide", "community", "homepage", "site", "contact"];

const fmtTime = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// Small, readable view of an entry's details (field names, before/after values).
function Details({ details }) {
  const rows = Object.entries(details || {}).filter(([, v]) => v !== null && v !== undefined && !(Array.isArray(v) && !v.length));
  if (!rows.length) return <p className="text-xs text-ink-muted">No extra details.</p>;
  return (
    <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-[max-content_1fr]">
      {rows.map(([key, value]) => (
        <div key={key} className="contents">
          <dt className="text-ink-muted">{key.replace(/([A-Z])/g, " $1").toLowerCase()}</dt>
          <dd className="break-words text-ink">{Array.isArray(value) ? value.join(", ") : String(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

// Admin -> Activity log: who changed what, and when. Read-only.
export default function AdminActivity() {
  const [targetType, setTargetType] = useState("");
  const [search, setSearch] = useState("");
  const [actor, setActor] = useState(""); // the search actually sent (after a short pause in typing)
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [openId, setOpenId] = useState(null);
  const loadKey = `${targetType}|${actor}|${page}|${reloadKey}`;
  const [result, setResult] = useState({ key: "", data: null, error: "" });
  const loading = result.key !== loadKey;

  useEffect(() => {
    const timer = setTimeout(() => { setActor(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let ignore = false;
    const params = new URLSearchParams({ page: String(page) });
    if (targetType) params.set("targetType", targetType);
    if (actor) params.set("actor", actor);
    api(`/admin/activity?${params}`)
      .then((data) => { if (!ignore) setResult({ key: loadKey, data, error: "" }); })
      .catch((err) => { if (!ignore) setResult((r) => ({ key: loadKey, data: r.data, error: err.message })); });
    return () => { ignore = true; };
  }, [loadKey, page, targetType, actor]);

  const data = result.data;
  const entries = data?.entries || [];

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Activity log</h1>
          <p className="text-sm text-ink-muted">Who changed what, and when. Entries can't be edited or deleted, and are kept for one year.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <label htmlFor="activity-search" className="sr-only">Search by admin name or email</label>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            id="activity-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Admin name or email"
            className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-9 text-sm text-ink outline-none placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40"
          />
          {search && (
            <button onClick={() => setSearch("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink">
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <div role="group" aria-label="Filter by type" className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((t) => (
          <button
            key={t || "all"}
            type="button"
            onClick={() => { setTargetType(t); setPage(1); }}
            aria-pressed={targetType === t}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
              targetType === t ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink hover:border-brand-text"
            }`}
          >
            {t ? TYPE_LABELS[t] : "All"}
          </button>
        ))}
      </div>

      {result.error && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
        </div>
      )}

      {loading && !data && (
        <div className="space-y-2" aria-busy="true">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-line" />)}</div>
      )}

      {data && entries.length === 0 && !loading && (
        <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
          <History size={26} className="mx-auto text-brand-text" aria-hidden="true" />
          <p className="mt-2 font-medium text-ink">No activity found</p>
          <p className="mt-1 text-sm text-ink-muted">
            {actor || targetType ? "Try another filter or search." : "Admin actions (edits, prices, refunds, reviews…) will appear here."}
          </p>
        </div>
      )}

      {entries.length > 0 && (
        <ul className={`divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface ${loading ? "opacity-60" : ""}`}>
          {entries.map((entry) => {
            const open = openId === entry._id;
            return (
              <li key={entry._id}>
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : entry._id)}
                  aria-expanded={open}
                  className="flex w-full flex-wrap items-start gap-3 px-4 py-3 text-left hover:bg-page/60"
                >
                  <div className="min-w-0 flex-1 basis-64">
                    <p className="text-sm text-ink">{entry.summary}</p>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">
                      {entry.actorName || "An admin"}{entry.actorEmail ? ` (${entry.actorEmail})` : ""} · {fmtTime(entry.createdAt)}
                    </p>
                  </div>
                  <Badge tone="muted">{TYPE_LABELS[entry.targetType] || entry.targetType}</Badge>
                  {open ? <ChevronUp size={16} className="mt-0.5 text-ink-muted" aria-hidden="true" /> : <ChevronDown size={16} className="mt-0.5 text-ink-muted" aria-hidden="true" />}
                </button>
                {open && (
                  <div className="border-t border-line bg-page px-4 py-3">
                    <Details details={entry.details} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-line px-3 py-1.5 text-ink hover:bg-brand-soft disabled:opacity-40">Previous</button>
          <span className="text-ink-muted">Page {data.page} of {data.pages}</span>
          <button disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-line px-3 py-1.5 text-ink hover:bg-brand-soft disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
}
