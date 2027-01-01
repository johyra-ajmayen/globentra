import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { ChevronDown, Search, Video, X } from "lucide-react";
import { api } from "../lib/api";
import { useLanguage } from "../context/LanguageContext";

// Splits plain text into paragraphs. A blank line or a single newline starts a new paragraph.
const paragraphs = (body = "") =>
  body.split(/\n+/).map((line) => line.trim()).filter(Boolean);

// An entry in the reader's language: each Bangla field that is filled in replaces the English one.
function localEntry(entry, lang) {
  if (lang !== "bn" || !entry.bn) return entry;
  const local = { ...entry };
  for (const key of ["title", "body", "category"]) if (entry.bn[key]) local[key] = entry.bn[key];
  return local;
}

function FaqItem({ entry }) {
  return (
    <details className="group rounded-xl border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden">
        <span>{entry.title}</span>
        <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-ink-muted transition group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-line px-4 py-3.5 text-sm leading-7 text-ink-muted">
        {paragraphs(entry.body).map((line, index) => <p key={index}>{line}</p>)}
      </div>
    </details>
  );
}

function GuideCard({ entry }) {
  const { t } = useLanguage();
  return (
    <article className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-medium text-brand-text">
          {entry.category || t("guidance.general")}
        </span>
      </div>
      <h2 className="mt-2 font-sans text-base font-semibold text-ink">{entry.title}</h2>
      <div className="mt-2 space-y-3 text-sm leading-7 text-ink-muted">
        {paragraphs(entry.body).map((line, index) => <p key={index}>{line}</p>)}
      </div>
    </article>
  );
}

export default function GuidancePage() {
  const { t, n, lang } = useLanguage();
  const [reloadKey, setReloadKey] = useState(0);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("");        // "" = all, "faq" or "guide"
  const [category, setCategory] = useState("");
  const [result, setResult] = useState({ key: -1, entries: null, error: "" });

  useEffect(() => {
    let ignore = false;
    api("/guidance")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, entries: data.entries, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, entries: null, error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  const loading = result.key !== reloadKey;
  // Keep the array stable between renders so the memos below do not recompute.
  // On the Bangla site each entry shows its Bangla text where the admin wrote one.
  const entries = useMemo(() => (result.entries || []).map((entry) => localEntry(entry, lang)), [result.entries, lang]);

  const faqCount = entries.filter((entry) => entry.kind === "faq").length;
  const guideCount = entries.filter((entry) => entry.kind === "guide").length;

  // Apply the kind, category and search filters in one pass.
  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (kind && entry.kind !== kind) return false;
      if (category && entry.category !== category) return false;
      if (!needle) return true;
      return [entry.title, entry.body, entry.category]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(needle));
    });
  }, [entries, kind, category, search]);

  // Categories come from the entries that match the current kind/search,
  // so a chip never leads to an empty list.
  const categories = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return [...new Set(
      entries
        .filter((entry) => !kind || entry.kind === kind)
        .filter((entry) => !needle || [entry.title, entry.body, entry.category].filter(Boolean).some((value) => value.toLowerCase().includes(needle)))
        .map((entry) => entry.category)
        .filter(Boolean)
    )].sort((a, b) => a.localeCompare(b));
  }, [entries, kind, search]);

  const faqs = filtered.filter((entry) => entry.kind === "faq");
  const guides = filtered.filter((entry) => entry.kind === "guide");
  const hasFilters = Boolean(kind || category || search.trim());

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("guidance.eyebrow")}</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">{t("guidance.heading")}</h1>
        <p className="mt-3 leading-7 text-ink-muted">
          {t("guidance.intro")}
        </p>
      </div>

      {loading ? (
        <div className="mt-8 space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="h-16 animate-pulse rounded-xl bg-line" />
          ))}
        </div>
      ) : result.error ? (
        <div role="alert" className="mt-8 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((key) => key + 1)} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      ) : entries.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-line bg-surface p-10 text-center">
          <h2 className="font-sans text-lg font-semibold text-ink">{t("guidance.emptyTitle")}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            {t("guidance.emptyText")}
          </p>
          <Link to="/opportunities" className="mt-5 inline-block rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-hover">
            {t("common.browse")}
          </Link>
        </div>
      ) : (
        <>
          {/* Search + kind tabs */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div role="group" aria-label={t("guidance.filterType")} className="flex flex-wrap gap-2">
              {[
                { value: "", label: t("guidance.all"), count: entries.length },
                { value: "faq", label: t("guidance.faqs"), count: faqCount },
                { value: "guide", label: t("guidance.guides"), count: guideCount },
              ].map((tab) => (
                <button
                  key={tab.value || "all"}
                  onClick={() => { setKind(tab.value); setCategory(""); }}
                  aria-pressed={kind === tab.value}
                  className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
                    kind === tab.value
                      ? "border-brand bg-brand text-white"
                      : "border-line text-ink hover:border-brand-text hover:text-brand-text"
                  }`}
                >
                  {tab.label} <span className={kind === tab.value ? "text-white/80" : "text-ink-muted"}>{n(tab.count)}</span>
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <label htmlFor="guidance-search" className="sr-only">{t("guidance.searchLabel")}</label>
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                id="guidance-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("guidance.searchPlaceholder")}
                className="w-full rounded-lg border border-line bg-surface py-2 pl-9 pr-8 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40"
              />
              {search && (
                <button onClick={() => setSearch("")} aria-label={t("explore.clearSearch")} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink">
                  <X size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Category chips */}
          {categories.length > 1 && (
            <div role="group" aria-label={t("guidance.filterCategory")} className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={() => setCategory("")}
                aria-pressed={category === ""}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                  category === "" ? "border-brand bg-brand-soft text-brand-text" : "border-line text-ink-muted hover:text-ink"
                }`}
              >
                {t("guidance.allCategories")}
              </button>
              {categories.map((name) => (
                <button
                  key={name}
                  onClick={() => setCategory(name)}
                  aria-pressed={category === name}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    category === name ? "border-brand bg-brand-soft text-brand-text" : "border-line text-ink-muted hover:text-ink"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="mt-8 rounded-xl border border-line bg-surface p-8 text-center">
              <p className="text-sm text-ink-muted">{t("guidance.noMatch")}</p>
              {hasFilters && (
                <button onClick={() => { setSearch(""); setKind(""); setCategory(""); }} className="mt-2 text-sm font-medium text-brand-text hover:underline">
                  {t("guidance.clearFilters")}
                </button>
              )}
            </div>
          ) : (
            <div className="mt-6 space-y-8">
              {faqs.length > 0 && (
                <section>
                  <h2 className="mb-3 font-sans text-lg font-semibold text-ink">
                    {kind === "faq" ? t("guidance.faqLong") : t("guidance.faqs")}
                  </h2>
                  <div className="space-y-2">
                    {faqs.map((entry) => <FaqItem key={entry._id} entry={entry} />)}
                  </div>
                </section>
              )}

              {guides.length > 0 && (
                <section>
                  <h2 className="mb-3 font-sans text-lg font-semibold text-ink">{t("guidance.guides")}</h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {guides.map((entry) => <GuideCard key={entry._id} entry={entry} />)}
                  </div>
                </section>
              )}
            </div>
          )}

          <p className="mt-10 text-xs text-ink-muted">
            {t("guidance.stillUnsure")}
          </p>
        </>
      )}

      {/* Phase 5: when reading is not enough, a free video call with an advisor. */}
      <section aria-labelledby="guidance-advisor" className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand/30 bg-brand-soft p-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-text">
            <Video size={18} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="guidance-advisor" className="font-sans text-base font-semibold text-ink">{t("guidance.advisorTitle")}</h2>
            <p className="mt-0.5 text-sm text-ink-muted">{t("guidance.advisorText")}</p>
          </div>
        </div>
        <Link to="/consultations" className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">
          {t("guidance.advisorCta")}
        </Link>
      </section>
    </div>
  );
}
