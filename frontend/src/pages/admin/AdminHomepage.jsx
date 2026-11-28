import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { Eye, Save, RotateCcw, Search, Plus, Trash2, GripVertical, Megaphone, Sparkles, MapPin, LayoutTemplate, ImageIcon } from "lucide-react";
import { api, assetUrl } from "../../lib/api";
import ImagePicker from "../../components/admin/ImagePicker";
import OpportunityCard from "../../components/OpportunityCard";
import { typeLabels } from "../../lib/opportunityOptions";

// The shape of a fresh configuration. Matches the backend model / validator.
const emptyForm = {
  heroHeading: "",
  heroSubtitle: "",
  heroImage: "",
  primaryCtaText: "",
  primaryCtaLink: "",
  secondaryCtaText: "",
  secondaryCtaLink: "",
  announcementText: "",
  announcementVisible: false,
  howItWorksHeading: "",
  howItWorksSubtitle: "",
  featuredOpportunityIds: [],
  featuredDestinations: [],
  status: "draft",
};

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

// A labelled field wrapper (label + control + hint).
function Field({ id, label, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-ink">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

// A collapsible workspace section with a number badge, icon, title and description.
function Section({ step, icon: Icon, title, description, children, defaultOpen = true }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-page/60 sm:px-5"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
          <Icon size={18} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Step {step}</span>
          </span>
          <span className="block font-sans text-base font-semibold text-ink">{title}</span>
          {description && <span className="block truncate text-xs text-ink-muted">{description}</span>}
        </span>
        <span className="text-xs font-medium text-brand-text">{open ? "Hide" : "Show"}</span>
      </button>
      {open && <div className="space-y-4 border-t border-line px-4 py-4 sm:px-5">{children}</div>}
    </section>
  );
}

export default function AdminHomepage() {
  const [form, setForm] = useState(emptyForm);
  const [savedSnapshot, setSavedSnapshot] = useState(""); // JSON of the last saved form, for the unsaved warning
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(""); // success message
  const [error, setError] = useState("");     // save error

  // Data for pickers
  const [published, setPublished] = useState([]); // published opportunities (selectable)
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const { homepage } = await api("/admin/homepage");
      const next = { ...emptyForm, ...homepage };
      // Drop server-only fields so the form stays clean
      delete next._id;
      delete next.updatedBy;
      delete next.createdAt;
      delete next.updatedAt;
      setForm(next);
      setSavedSnapshot(JSON.stringify(next));
    } catch (err) {
      setLoadError(err.message);
    }
    setLoading(false);
  }, []);

  // First load of the configuration (deferred a tick to avoid a synchronous setState in the effect).
  useEffect(() => { Promise.resolve().then(load); }, [load]);

  // Load a page of published opportunities for the featured picker.
  useEffect(() => {
    let ignore = false;
    api("/admin/opportunities?status=published")
      .then((data) => { if (!ignore) setPublished(data.opportunities || []); })
      .catch(() => {});
    return () => { ignore = true; };
  }, []);

  // Debounced search across ALL published opportunities (the picker only preloads one page).
  useEffect(() => {
    const term = search.trim();
    if (!term) {
      Promise.resolve().then(() => { setSearchResults([]); setSearching(false); });
      return;
    }
    const timer = setTimeout(() => {
      setSearching(true);
      api(`/admin/opportunities?status=published&search=${encodeURIComponent(term)}`)
        .then((data) => setSearchResults(data.opportunities || []))
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false));
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const set = (name, value) => {
    setForm((f) => ({ ...f, [name]: value }));
    setMessage("");
  };

  const dirty = useMemo(() => JSON.stringify(form) !== savedSnapshot, [form, savedSnapshot]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const handleSave = async (statusOverride) => {
    setSaving(true);
    setError("");
    setMessage("");
    const status = statusOverride || form.status;
    try {
      const { homepage } = await api("/admin/homepage", { method: "PUT", body: { ...form, status } });
      const next = { ...emptyForm, ...homepage };
      delete next._id; delete next.updatedBy; delete next.createdAt; delete next.updatedAt;
      setForm(next);
      setSavedSnapshot(JSON.stringify(next));
      setMessage(status === "published" ? "Homepage published. Visitors now see this content." : "Draft saved. Only admins can see this content.");
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  };

  // ---- Featured opportunities helpers ----
  const featuredIds = form.featuredOpportunityIds;
  const featuredSet = useMemo(() => new Set(featuredIds), [featuredIds]);

  // Resolve the currently featured ids to full records (from the preloaded page + search results).
  const featuredRecords = useMemo(() => {
    const pool = [...published, ...searchResults];
    const seen = new Set();
    return featuredIds
      .map((id) => pool.find((o) => o._id === id))
      .filter((o) => o && !seen.has(o._id) && seen.add(o._id));
  }, [featuredIds, published, searchResults]);

  const addFeatured = (id) => {
    if (featuredSet.has(id) || featuredIds.length >= 6) return;
    set("featuredOpportunityIds", [...featuredIds, id]);
  };
  const removeFeatured = (id) => set("featuredOpportunityIds", featuredIds.filter((x) => x !== id));
  const moveFeatured = (index, dir) => {
    const next = [...featuredIds];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    set("featuredOpportunityIds", next);
  };

  const pickerList = search.trim() ? searchResults : published;

  // ---- Featured destinations helpers ----
  const addDestination = () => {
    if (form.featuredDestinations.length >= 8) return;
    set("featuredDestinations", [...form.featuredDestinations, { country: "", label: "" }]);
  };
  const updateDestination = (index, key, value) =>
    set("featuredDestinations", form.featuredDestinations.map((d, i) => (i === index ? { ...d, [key]: value } : d)));
  const removeDestination = (index) =>
    set("featuredDestinations", form.featuredDestinations.filter((_, i) => i !== index));

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-3">
        {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-line" />)}
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-line bg-surface p-8 text-center">
        <p role="alert" className="font-medium text-danger-text">{loadError}</p>
        <button onClick={load} className="mt-3 text-sm font-medium text-brand-text hover:underline">Try again</button>
      </div>
    );
  }

  const sectionDesc = (text, fallback) => text || fallback;

  return (
    <div className="mx-auto max-w-4xl pb-16">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Homepage</h1>
          <p className="text-sm text-ink-muted">Edit the content visitors see on the landing page.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/" target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink transition hover:bg-brand-soft">
            <Eye size={15} aria-hidden="true" /> View site
          </Link>
        </div>
      </div>

      {/* Status / messages */}
      {message && <p role="status" className="mb-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">{message}</p>}
      {error && <p role="alert" className="mb-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
      {dirty && (
        <p className="mb-3 rounded-lg bg-warm/15 px-3 py-2 text-sm text-ink">
          You have unsaved changes.
        </p>
      )}

      <div className="space-y-4">
        {/* 1. HERO */}
        <Section step={1} icon={ImageIcon} title="Hero section" description={sectionDesc(form.heroHeading, "Headline and call-to-action at the top of the page")}>
          <Field id="heroHeading" label="Heading" hint="The main headline. Leave empty to use the default.">
            <input id="heroHeading" value={form.heroHeading} onChange={(e) => set("heroHeading", e.target.value)} maxLength={200} className={inputClass} placeholder="Your dreams deserve a global destination." />
          </Field>
          <Field id="heroSubtitle" label="Subtitle">
            <textarea id="heroSubtitle" value={form.heroSubtitle} onChange={(e) => set("heroSubtitle", e.target.value)} rows={3} maxLength={1000} className={inputClass} placeholder="A short supporting sentence." />
          </Field>
          <ImagePicker value={form.heroImage} onChange={(v) => set("heroImage", v)} label="Hero image (optional)" hint="Leave empty to keep the signature illustration. Recommended 1200×675 (16:9)." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="primaryCtaText" label="Primary button text">
              <input id="primaryCtaText" value={form.primaryCtaText} onChange={(e) => set("primaryCtaText", e.target.value)} maxLength={60} className={inputClass} placeholder="Explore opportunities" />
            </Field>
            <Field id="primaryCtaLink" label="Primary button link" hint="A path like /opportunities or a full https:// link.">
              <input id="primaryCtaLink" value={form.primaryCtaLink} onChange={(e) => set("primaryCtaLink", e.target.value)} maxLength={300} className={inputClass} placeholder="/opportunities" />
            </Field>
            <Field id="secondaryCtaText" label="Secondary button text">
              <input id="secondaryCtaText" value={form.secondaryCtaText} onChange={(e) => set("secondaryCtaText", e.target.value)} maxLength={60} className={inputClass} placeholder="Meet your AI guide" />
            </Field>
            <Field id="secondaryCtaLink" label="Secondary button link" hint="A path like #ai-assistant or a full https:// link.">
              <input id="secondaryCtaLink" value={form.secondaryCtaLink} onChange={(e) => set("secondaryCtaLink", e.target.value)} maxLength={300} className={inputClass} placeholder="#ai-assistant" />
            </Field>
          </div>
        </Section>

        {/* 2. ANNOUNCEMENT */}
        <Section step={2} icon={Megaphone} title="Announcement bar" description={sectionDesc(form.announcementText, "A slim banner shown above the page")}>
          <Field id="announcementText" label="Announcement text" hint="Leave empty to hide the bar.">
            <input id="announcementText" value={form.announcementText} onChange={(e) => set("announcementText", e.target.value)} maxLength={200} className={inputClass} placeholder="e.g. Applications for 2027 are now open" />
          </Field>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={form.announcementVisible} onChange={(e) => set("announcementVisible", e.target.checked)} className="accent-brand" />
            Show the announcement bar (requires text above)
          </label>
        </Section>

        {/* 3. FEATURED OPPORTUNITIES */}
        <Section step={3} icon={Sparkles} title="Featured opportunities" description={`${featuredIds.length} of 6 selected — chosen from published opportunities`}>
          {/* Current selection */}
          {featuredIds.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line bg-page p-5 text-center text-sm text-ink-muted">
              No featured opportunities yet. Search and add some below, or leave empty to show the newest published.
            </div>
          ) : (
            <ul className="space-y-2">
              {featuredIds.map((id, index) => {
                const rec = featuredRecords.find((r) => r._id === id);
                return (
                  <li key={id} className="flex items-center gap-2 rounded-lg border border-line bg-page px-3 py-2">
                    <GripVertical size={16} className="shrink-0 text-ink-muted" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">{rec ? rec.title : "Loading…"}</p>
                      {rec && <p className="truncate text-xs text-ink-muted">{[typeLabels[rec.type], rec.country].filter(Boolean).join(" · ")}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button type="button" onClick={() => moveFeatured(index, -1)} disabled={index === 0} aria-label="Move up" className="rounded p-1 text-ink-muted hover:text-ink disabled:opacity-40">↑</button>
                      <button type="button" onClick={() => moveFeatured(index, 1)} disabled={index === featuredIds.length - 1} aria-label="Move down" className="rounded p-1 text-ink-muted hover:text-ink disabled:opacity-40">↓</button>
                      <button type="button" onClick={() => removeFeatured(id)} aria-label="Remove" className="rounded p-1 text-danger-text hover:bg-danger-bg"><Trash2 size={15} /></button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Search + add */}
          <div className="mt-2">
            <div className="relative">
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search published opportunities to feature" className={`${inputClass} pl-9`} aria-label="Search opportunities" />
            </div>
            <div className="mt-2 max-h-64 space-y-1 overflow-auto rounded-lg border border-line">
              {searching ? (
                <p className="p-3 text-sm text-ink-muted">Searching…</p>
              ) : pickerList.length === 0 ? (
                <p className="p-3 text-sm text-ink-muted">{search.trim() ? "No matches." : "No published opportunities yet."}</p>
              ) : (
                pickerList.map((o) => {
                  const added = featuredSet.has(o._id);
                  return (
                    <div key={o._id} className="flex items-center gap-2 px-3 py-2 hover:bg-page/60">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-ink">{o.title}</p>
                        <p className="truncate text-xs text-ink-muted">{[typeLabels[o.type], o.country].filter(Boolean).join(" · ")}</p>
                      </div>
                      <button type="button" onClick={() => addFeatured(o._id)} disabled={added || featuredIds.length >= 6}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-brand-text transition hover:bg-brand-soft disabled:opacity-40">
                        {added ? "Added" : <><Plus size={13} aria-hidden="true" /> Add</>}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </Section>

        {/* 4. FEATURED DESTINATIONS */}
        <Section step={4} icon={MapPin} title="Featured destinations" description={`${form.featuredDestinations.length} of 8 selected — leave empty to use live countries`}>
          {form.featuredDestinations.length === 0 ? (
            <div className="rounded-lg border border-dashed border-line bg-page p-5 text-center text-sm text-ink-muted">
              No custom destinations. The homepage will show countries that have published opportunities.
            </div>
          ) : (
            <ul className="space-y-2">
              {form.featuredDestinations.map((d, index) => (
                <li key={index} className="flex flex-col gap-2 sm:flex-row">
                  <input value={d.country} onChange={(e) => updateDestination(index, "country", e.target.value)} maxLength={80} placeholder="Country (e.g. Germany)" className={`${inputClass} sm:flex-1`} aria-label="Country" />
                  <input value={d.label} onChange={(e) => updateDestination(index, "label", e.target.value)} maxLength={120} placeholder="Short label (optional)" className={`${inputClass} sm:flex-1`} aria-label="Label" />
                  <button type="button" onClick={() => removeDestination(index)} aria-label="Remove destination" className="flex h-9 w-9 shrink-0 items-center justify-center self-center rounded-lg border border-danger-text/40 text-danger-text transition hover:bg-danger-bg">
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" onClick={addDestination} disabled={form.featuredDestinations.length >= 8}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-brand-text transition hover:bg-brand-soft disabled:opacity-40">
            <Plus size={15} aria-hidden="true" /> Add destination
          </button>
        </Section>

        {/* 5. HOW IT WORKS */}
        <Section step={5} icon={LayoutTemplate} title="How it works" description={sectionDesc(form.howItWorksHeading, "Heading for the four-step section")}>
          <Field id="howItWorksHeading" label="Heading">
            <input id="howItWorksHeading" value={form.howItWorksHeading} onChange={(e) => set("howItWorksHeading", e.target.value)} maxLength={200} className={inputClass} placeholder="From curious to applying, in four steps." />
          </Field>
          <Field id="howItWorksSubtitle" label="Subtitle (optional)">
            <textarea id="howItWorksSubtitle" value={form.howItWorksSubtitle} onChange={(e) => set("howItWorksSubtitle", e.target.value)} rows={2} maxLength={600} className={inputClass} placeholder="A short line under the heading." />
          </Field>
        </Section>
      </div>

      {/* Live preview */}
      <div className="mt-6">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">
          <Eye size={15} aria-hidden="true" /> Live preview
        </h2>
        <div className="overflow-hidden rounded-xl border border-line bg-surface">
          {/* Hero preview */}
          <div className="grid gap-4 p-5 sm:grid-cols-2 sm:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-brand-text">Your journey starts here</p>
              <h3 className="mt-2 text-2xl font-semibold leading-tight text-ink">{form.heroHeading || "Your dreams deserve a global destination."}</h3>
              <p className="mt-2 text-sm leading-6 text-ink-muted">{form.heroSubtitle || "Your hero subtitle will appear here."}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-brand px-4 py-1.5 text-sm font-medium text-white">{form.primaryCtaText || "Primary"}</span>
                <span className="rounded-full border border-brand-text px-4 py-1.5 text-sm font-medium text-brand-text">{form.secondaryCtaText || "Secondary"}</span>
              </div>
            </div>
            <div className="flex items-center justify-center rounded-lg border border-dashed border-line bg-page p-3 text-xs text-ink-muted">
              {form.heroImage ? (
                <img src={assetUrl(form.heroImage)} alt="Hero preview" className="max-h-40 w-full rounded object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} />
              ) : (
                <span className="flex flex-col items-center gap-1 py-6"><ImageIcon size={22} aria-hidden="true" /> Signature illustration</span>
              )}
            </div>
          </div>

          {/* Announcement preview */}
          {form.announcementVisible && form.announcementText && (
            <div className="border-t border-line bg-brand px-4 py-2 text-center text-sm text-white">{form.announcementText}</div>
          )}

          {/* Featured opportunities preview */}
          {featuredIds.length > 0 && (
            <div className="border-t border-line p-5">
              <p className="mb-3 text-sm font-semibold text-ink">Featured opportunities</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {featuredRecords.map((o) => <OpportunityCard key={o._id} item={o} />)}
              </div>
              {featuredRecords.length === 0 && <p className="text-sm text-ink-muted">Selected opportunities will preview here once loaded.</p>}
            </div>
          )}

          {/* How it works preview */}
          <div className="border-t border-line p-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-text">How it works</p>
            <h3 className="mt-2 text-xl font-semibold text-ink">{form.howItWorksHeading || "From curious to applying, in four steps."}</h3>
            {form.howItWorksSubtitle && <p className="mt-1 text-sm text-ink-muted">{form.howItWorksSubtitle}</p>}
          </div>
        </div>
      </div>

      {/* Sticky action bar */}
      <div className="sticky bottom-0 z-40 -mx-4 border-t border-line bg-page/95 px-4 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
        <div className="flex flex-wrap items-center justify-between gap-2 py-3">
          <span className="text-xs text-ink-muted">
            Status: <span className="font-medium text-ink">{form.status === "published" ? "Published" : "Draft"}</span>
            {dirty && <span className="ml-2 text-warm">• Unsaved</span>}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={load} disabled={saving || !dirty}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-medium text-ink transition hover:bg-brand-soft disabled:opacity-40">
              <RotateCcw size={15} aria-hidden="true" /> Reset
            </button>
            <button type="button" onClick={() => handleSave("draft")} disabled={saving}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink transition hover:bg-brand-soft disabled:opacity-60">
              {saving ? "Saving…" : "Save draft"}
            </button>
            <button type="button" onClick={() => handleSave("published")} disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60">
              <Save size={15} aria-hidden="true" /> {saving ? "Saving…" : "Save & publish"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}