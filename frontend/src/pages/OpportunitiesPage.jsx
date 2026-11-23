import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Search, X } from "lucide-react";
import { api } from "../lib/api";
import OpportunityCard from "../components/OpportunityCard";
import { typeOptions, degreeOptions, fundingOptions } from "../lib/opportunityOptions";

const selectClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

export default function OpportunitiesPage() {
  // The filters live in the web address (the "?type=...&country=..." part).
  // useSearchParams lets us read and change that part.
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get("search") || "";
  const type = searchParams.get("type") || "";
  const country = searchParams.get("country") || "";
  const degree = searchParams.get("degree") || "";
  const funding = searchParams.get("funding") || "";
  const page = Math.max(parseInt(searchParams.get("page")) || 1, 1);

  const [searchText, setSearchText] = useState(search); // what is typed in the box
  const timer = useRef(null);                            // remembers the "wait for typing to stop" timer
  const [countries, setCountries] = useState([]);        // options for the country dropdown
  const [reloadKey, setReloadKey] = useState(0);         // change it to try loading again

  // The answer from the server, remembered together with WHICH request it belongs to
  const [result, setResult] = useState({ key: null, data: null, error: "" });

  // Build the request address from the current filters
  const query = new URLSearchParams();
  if (search) query.set("search", search);
  if (type) query.set("type", type);
  if (country) query.set("country", country);
  if (degree) query.set("degree", degree);
  if (funding) query.set("funding", funding);
  query.set("page", page);
  const queryString = query.toString();
  const requestKey = `${queryString}|${reloadKey}`;

  // We are "loading" whenever the stored answer belongs to an older request
  const loading = result.key !== requestKey;

  // Load results whenever the filters, the page or reloadKey change
  useEffect(() => {
    let ignore = false; // if the filters change again, the older answer is ignored

    api(`/opportunities?${queryString}`)
      .then((data) => { if (!ignore) setResult({ key: requestKey, data, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: requestKey, data: null, error: err.message }); });

    return () => { ignore = true; };
  }, [queryString, requestKey]);

  // Load the country list once, for the dropdown
  useEffect(() => {
    api("/opportunities/filters")
      .then((data) => setCountries(data.countries))
      .catch(() => {}); // if it fails, the dropdown just stays empty
  }, []);

  // Stop a waiting search timer if the page is closed
  useEffect(() => {
    const pending = timer; // keep the ref object itself (not .current) so the cleanup is lint-safe
    return () => clearTimeout(pending.current);
  }, []);

  // Changes some filters in the address. Changing a filter always returns to page 1.
  const updateParams = (changes) => {
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
      if (!("page" in changes)) next.delete("page");
      return next;
    });
  };

  // Typing in the search box: update the box instantly, but only search 350ms after typing stops
  const handleSearchChange = (e) => {
    const value = e.target.value;
    setSearchText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => updateParams({ search: value.trim() }), 350);
  };

  const clearSearch = () => {
    clearTimeout(timer.current);
    setSearchText("");
    updateParams({ search: "" });
  };

  const hasFilters = Boolean(search || type || country || degree || funding);
  const clearFilters = () => {
    clearTimeout(timer.current);
    setSearchText("");
    setSearchParams({}); // empty address = no filters
  };

  const goToPage = (newPage) => {
    updateParams({ page: newPage > 1 ? String(newPage) : "" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const items = result.data?.opportunities || [];
  const total = result.data?.total ?? 0;
  const pages = result.data?.pages ?? 1;
  const showError = Boolean(result.error) && !loading;
  const isEmpty = !loading && !result.error && items.length === 0;

  const typeTabs = [{ value: "", label: "All" }, ...typeOptions];

  return (
    <>
      {/* HEADER: title, search and type tabs */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-7xl px-6 py-8">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">Opportunity Explorer</p>
          <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">Find your next opportunity</h1>
          <p className="mt-2 max-w-2xl text-ink-muted">
            Browse scholarships, universities and study destinations. Always confirm details on the official website.
          </p>

          {/* Search */}
          <div className="relative mt-5 max-w-2xl">
            <label htmlFor="explore-search" className="sr-only">Search opportunities</label>
            <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input
              id="explore-search"
              value={searchText}
              onChange={handleSearchChange}
              placeholder="Search by title, organization or country"
              className="w-full rounded-xl border border-line bg-page py-3 pl-10 pr-10 text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40"
            />
            {searchText && (
              <button onClick={clearSearch} aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink">
                <X size={16} />
              </button>
            )}
          </div>

          {/* Type tabs */}
          <div role="group" aria-label="Opportunity type" className="mt-4 flex flex-wrap gap-2">
            {typeTabs.map((o) => (
              <button
                key={o.value || "all"}
                onClick={() => updateParams({ type: o.value })}
                aria-pressed={type === o.value}
                className={`rounded-full border px-4 py-1.5 text-sm font-medium transition ${
                  type === o.value
                    ? "border-brand bg-brand text-white"
                    : "border-line text-ink hover:border-brand-text hover:text-brand-text"
                }`}
              >
                {o.label === "All" ? "All" : `${o.label}s`}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* RESULTS */}
      <div className="mx-auto max-w-7xl px-6 py-6">

        {/* Filters */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div>
            <label htmlFor="f-country" className="sr-only">Country</label>
            <select id="f-country" value={country} onChange={(e) => updateParams({ country: e.target.value })} className={selectClass}>
              <option value="">All countries</option>
              {countries.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="f-degree" className="sr-only">Degree level</label>
            <select id="f-degree" value={degree} onChange={(e) => updateParams({ degree: e.target.value })} className={selectClass}>
              <option value="">Any degree level</option>
              {degreeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="f-funding" className="sr-only">Funding</label>
            <select id="f-funding" value={funding} onChange={(e) => updateParams({ funding: e.target.value })} className={selectClass}>
              <option value="">Any funding</option>
              {fundingOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <button
            onClick={clearFilters}
            disabled={!hasFilters}
            className="rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink transition hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-40"
          >
            Clear all filters
          </button>
        </div>

        {/* Result count (aria-live: screen readers announce changes politely) */}
        <p aria-live="polite" className="mb-4 mt-4 text-sm text-ink-muted">
          {loading && items.length === 0
            ? "Loading..."
            : `${total} ${total === 1 ? "opportunity" : "opportunities"}${hasFilters ? " match your filters" : ""}`}
        </p>

        {/* Error */}
        {showError && (
          <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
            <span>{result.error}</span>
            <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
          </div>
        )}

        {/* First load: grey placeholder cards */}
        {loading && items.length === 0 && !showError && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-48 animate-pulse rounded-2xl bg-line" />
            ))}
          </div>
        )}

        {/* Empty state */}
        {isEmpty && (
          <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
            <p className="font-medium text-ink">
              {hasFilters ? "No opportunities match your filters" : "No opportunities have been published yet"}
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              {hasFilters ? "Try different keywords, or remove some filters." : "Please check back soon."}
            </p>
            {hasFilters && (
              <button onClick={clearFilters} className="mt-3 text-sm font-medium text-brand-text hover:underline">
                Clear all filters
              </button>
            )}
          </div>
        )}

        {/* Cards (slightly faded while a new result loads) */}
        {items.length > 0 && (
          <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? "opacity-60 transition" : "transition"}`}>
            {items.map((item) => <OpportunityCard key={item._id} item={item} />)}
          </div>
        )}

        {/* Pagination */}
        {pages > 1 && (
          <nav aria-label="Pages" className="mt-6 flex items-center justify-between text-sm">
            <p className="text-ink-muted">Page {page} of {pages}</p>
            <div className="flex gap-2">
              <button onClick={() => goToPage(page - 1)} disabled={page <= 1 || loading}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium text-ink hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50">
                Previous
              </button>
              <button onClick={() => goToPage(page + 1)} disabled={page >= pages || loading}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium text-ink hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-50">
                Next
              </button>
            </div>
          </nav>
        )}
      </div>
    </>
  );
}