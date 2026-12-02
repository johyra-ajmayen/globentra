import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Search, X } from "lucide-react";
import { api } from "../lib/api";
import OpportunityCard from "../components/OpportunityCard";
import SaveSearchButton from "../components/SaveSearchButton";
import GlobeRoutes from "../assets/illustrations/GlobeRoutes";
import EmptyStateArt from "../assets/illustrations/EmptyStateArt";
import {
  typeOptions, degreeOptions, fundingOptions,
  typeLabels, degreeLabels, fundingLabels,
} from "../lib/opportunityOptions";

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
  const category = searchParams.get("category") || "";
  const subject = searchParams.get("subject") || "";
  const ielts = searchParams.get("ielts") || "";
  const openOnly = searchParams.get("open") === "1";
  const sort = searchParams.get("sort") === "deadline" ? "deadline" : "";
  const page = Math.max(parseInt(searchParams.get("page")) || 1, 1);

  const [searchText, setSearchText] = useState(search); // what is typed in the box
  const [subjectText, setSubjectText] = useState(subject); // what is typed in the subject box
  const timer = useRef(null);                            // remembers the "wait for typing to stop" timer
  const [countries, setCountries] = useState([]);        // options for the country dropdown
  const [categories, setCategories] = useState([]);      // used to show a readable category name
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
  if (category) query.set("category", category);
  if (subject) query.set("subject", subject);
  if (ielts) query.set("ielts", ielts);
  if (openOnly) query.set("open", "1");
  if (sort) query.set("sort", sort);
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

  // Load the country list and category names once, for the dropdown and the chips
  useEffect(() => {
    api("/opportunities/filters")
      .then((data) => setCountries(data.countries))
      .catch(() => {}); // if it fails, the dropdown just stays empty
    api("/categories")
      .then((data) => setCategories((data.categories || []).filter((c) => c.kind === "category")))
      .catch(() => {});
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

  // The subject box works like the search box: search 350ms after typing stops
  const handleSubjectChange = (e) => {
    const value = e.target.value;
    setSubjectText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => updateParams({ subject: value.trim() }), 350);
  };

  // (sort is an order, not a filter, so it does not count here)
  const hasFilters = Boolean(search || type || country || degree || funding || category || subject || ielts || openOnly);
  const clearFilters = () => {
    clearTimeout(timer.current);
    setSearchText("");
    setSubjectText("");
    setSearchParams(sort ? { sort } : {}); // empty address = no filters (keep the chosen order)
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

  // Explicit plurals: "University" + "s" would read "Universitys".
  const typeTabLabels = {
    scholarship: "Scholarships",
    university: "Universities",
    destination: "Study destinations",
    fellowship: "Fellowships",
    exchange: "Exchange programs",
    course: "Online courses",
    event: "Conferences",
  };

  const categoryLabel = categories.find((c) => c.slug === category)?.name || category;

  // Every active filter becomes a removable chip, so nobody has to hunt through
  // the dropdowns to find out why the result list looks the way it does.
  const activeChips = [
    search && { key: "search", label: `“${search}”` },
    type && { key: "type", label: typeLabels[type] || type },
    country && { key: "country", label: country },
    degree && { key: "degree", label: degreeLabels[degree] || degree },
    funding && { key: "funding", label: fundingLabels[funding] || funding },
    category && { key: "category", label: categoryLabel },
    subject && { key: "subject", label: `Subject: ${subject}` },
    ielts && { key: "ielts", label: `IELTS ${ielts} or lower` },
    openOnly && { key: "open", label: "Still open" },
  ].filter(Boolean);

  // The filters a search alert can be saved with ("still open" is always on for alerts,
  // and the order does not change what matches).
  const savableFilters = Object.fromEntries(
    Object.entries({ search, type, country, degree, funding, category, subject, ielts }).filter(([, value]) => value)
  );
  const canSaveSearch = Object.keys(savableFilters).length > 0;

  const removeFilter = (key) => {
    if (key === "search") clearSearch();
    else if (key === "subject") { setSubjectText(""); updateParams({ subject: "" }); }
    else updateParams({ [key]: "" });
  };

  return (
    <>
      {/* HEADER: title, search and type tabs */}
      <section className="relative overflow-hidden border-b border-line bg-surface">
        <div className="mx-auto grid max-w-7xl items-center gap-6 px-6 py-8 lg:grid-cols-[1fr_auto]">
          <div>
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
                  {o.value ? typeTabLabels[o.value] : "All"}
                </button>
              ))}
            </div>
          </div>

          {/* Original route illustration; decorative, hidden on smaller screens */}
          <GlobeRoutes className="hidden h-44 w-72 lg:block" />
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

        {/* Student filters (Module 17): subject, my IELTS score, still open, and the order */}
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div>
            <label htmlFor="f-subject" className="sr-only">Subject</label>
            <input
              id="f-subject"
              value={subjectText}
              onChange={handleSubjectChange}
              placeholder="Subject, e.g. engineering"
              className={`${selectClass} placeholder:text-ink-muted/70`}
            />
          </div>
          <div>
            <label htmlFor="f-ielts" className="sr-only">My IELTS score</label>
            <select id="f-ielts" value={ielts} onChange={(e) => updateParams({ ielts: e.target.value })} className={selectClass}>
              <option value="">Any IELTS requirement</option>
              {["5", "5.5", "6", "6.5", "7", "7.5", "8"].map((score) => (
                <option key={score} value={score}>My IELTS score: {Number(score).toFixed(1)}</option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink">
            <input type="checkbox" checked={openOnly} onChange={(e) => updateParams({ open: e.target.checked ? "1" : "" })} className="h-4 w-4 accent-brand" />
            Only still open
          </label>
          <div>
            <label htmlFor="f-sort" className="sr-only">Sort by</label>
            <select id="f-sort" value={sort} onChange={(e) => updateParams({ sort: e.target.value })} className={selectClass}>
              <option value="">Newest first</option>
              <option value="deadline">Deadline: soonest first</option>
            </select>
          </div>
        </div>
        {ielts && (
          <p className="mt-2 text-xs text-ink-muted">
            Showing listings that ask for IELTS {Number(ielts).toFixed(1)} or lower, plus those that don't state a single minimum. Always check the official requirements.
          </p>
        )}

        {/* Active filters */}
        {activeChips.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-ink-muted">Filtered by:</span>
            {activeChips.map((chip) => (
              <span key={chip.key} className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-1 font-medium text-brand-text">
                {chip.label}
                <button onClick={() => removeFilter(chip.key)} aria-label={`Remove ${chip.label} filter`} className="rounded-full p-0.5 hover:bg-brand/15">
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            ))}
            <button onClick={clearFilters} className="font-semibold text-brand-text hover:underline">Clear all</button>
            {/* key: a different search gets a fresh button */}
            {canSaveSearch && <SaveSearchButton key={JSON.stringify(savableFilters)} filters={savableFilters} />}
          </div>
        )}

        {/* Result count (aria-live: screen readers announce changes politely) */}
        <p aria-live="polite" className="mb-4 mt-4 text-sm text-ink-muted">
          {loading && items.length === 0
            ? "Loading opportunities…"
            : items.length > 0
              ? `Showing ${(page - 1) * 9 + 1}–${(page - 1) * 9 + items.length} of ${total}${hasFilters ? " matching opportunities" : " opportunities"}`
              : `${total} ${total === 1 ? "opportunity" : "opportunities"}${hasFilters ? " match your filters" : ""}`}
        </p>

        {/* Error */}
        {showError && (
          <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
            <span>{result.error}</span>
            <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
          </div>
        )}

        {/* First load: placeholders shaped like the real cards, so the page does not jump */}
        {loading && items.length === 0 && !showError && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-2xl border border-line bg-surface">
                <div className="aspect-[16/9] animate-pulse bg-line" />
                <div className="space-y-2 p-4">
                  <div className="h-3 w-1/3 animate-pulse rounded bg-line" />
                  <div className="h-4 w-4/5 animate-pulse rounded bg-line" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-line" />
                  <div className="h-6 w-1/2 animate-pulse rounded bg-line" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty state */}
        {isEmpty && (
          <div className="grid items-center gap-6 rounded-2xl border border-dashed border-line bg-surface p-8 text-center sm:grid-cols-[auto_1fr] sm:p-10 sm:text-left">
            <EmptyStateArt className="mx-auto h-32 w-48" />
            <div>
              <p className="font-medium text-ink">
                {hasFilters ? "No opportunities match your filters" : "No opportunities have been published yet"}
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                {hasFilters
                  ? "Try a different keyword, or remove a filter to widen the search."
                  : "Our team is checking the first listings. Please check back soon."}
              </p>
              {hasFilters && (
                <button onClick={clearFilters} className="mt-3 text-sm font-medium text-brand-text hover:underline">
                  Clear all filters
                </button>
              )}
            </div>
          </div>
        )}

        {/* Cards (slightly faded while a new result loads) */}
        {/* Heard by screen readers only: gives the result cards (h3) a section heading */}
        {items.length > 0 && <h2 className="sr-only">Search results</h2>}
        {items.length > 0 && (
          <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? "opacity-60 transition" : "transition"}`}>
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