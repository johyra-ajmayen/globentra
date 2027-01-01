import { useEffect, useState } from "react";
import { Pencil, Search, Trash2, X } from "lucide-react";
import { api } from "../../lib/api";
import ConfirmDialog from "../../components/ConfirmDialog";

const emptyForm = { kind: "faq", title: "", body: "", category: "", bnTitle: "", bnBody: "", bnCategory: "", order: 0, isPublished: true };

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function AdminGuidance() {
  const [data, setData] = useState({ entries: [], total: 0, page: 1, pages: 1, categories: [] });
  const [search, setSearch] = useState("");   // what is typed in the box
  const [query, setQuery] = useState("");     // what we actually send (after a short pause)
  const [kindFilter, setKindFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  // DEBOUNCE: wait 350ms after the last keystroke before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Load the list whenever the page, search, kind, category or reloadKey changes.
  useEffect(() => {
    let ignore = false;

    async function loadEntries() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page });
        if (query) params.set("search", query);
        if (kindFilter) params.set("kind", kindFilter);
        if (categoryFilter) params.set("category", categoryFilter);
        const result = await api(`/admin/guidance?${params}`);
        if (!ignore) setData(result);
      } catch (err) {
        if (!ignore) setError(err.message);
      }
      if (!ignore) setLoading(false);
    }

    loadEntries();
    return () => { ignore = true; };
  }, [page, query, kindFilter, categoryFilter, reloadKey]);

  // The success message disappears by itself after 3.5 seconds
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const set = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setFormError("");
  };

  const startEdit = (entry) => {
    setEditingId(entry._id);
    setForm({
      kind: entry.kind || "faq",
      title: entry.title,
      body: entry.body,
      category: entry.category || "",
      bnTitle: entry.bn?.title || "",
      bnBody: entry.bn?.body || "",
      bnCategory: entry.bn?.category || "",
      order: entry.order ?? 0,
      isPublished: entry.isPublished,
    });
    setFormError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (form.title.trim().length < 3) return setFormError("Question or title must be at least 3 characters");
    if (form.body.trim().length < 10) return setFormError("Answer or content must be at least 10 characters");

    setSaving(true);
    try {
      const body = {
        kind: form.kind,
        title: form.title.trim(),
        body: form.body.trim(),
        category: form.category.trim() || "General",
        // The Bangla version: an empty field shows the English text on the Bangla site.
        bn: { title: form.bnTitle.trim(), body: form.bnBody.trim(), category: form.bnCategory.trim() },
        order: Number(form.order) || 0,
        isPublished: form.isPublished,
      };
      await api(editingId ? `/admin/guidance/${editingId}` : "/admin/guidance", {
        method: editingId ? "PUT" : "POST",
        body,
      });
      setNotice(editingId ? "Entry updated." : "Entry added.");
      resetForm();
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFormError(err.message);
    }
    setSaving(false);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/admin/guidance/${toDelete._id}`, { method: "DELETE" });
      if (editingId === toDelete._id) resetForm();
      setNotice("Entry deleted.");
      setToDelete(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    }
    setDeleting(false);
  };

  const { entries, total, pages } = data;
  const isFaq = form.kind === "faq";

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-ink">FAQs &amp; guidance</h1>
          <p className="text-sm text-ink-muted">
            {total} {total === 1 ? "entry" : "entries"}
            {query && ` matching "${query}"`}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="guidance-admin-search" className="sr-only">Search entries</label>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            id="guidance-admin-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search questions, guides and categories"
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {notice && (
        <div role="status" className="mb-4 rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-text">{notice}</div>
      )}

      {error && (
        <div role="alert" className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{error}</span>
          <button onClick={() => { setError(""); setReloadKey((key) => key + 1); }} className="font-semibold underline">Try again</button>
        </div>
      )}

      {/* Create / edit form */}
      <form onSubmit={handleSubmit} noValidate className="mb-6 rounded-xl border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-sans text-base font-semibold text-ink">{editingId ? "Edit entry" : "New entry"}</h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
              <X size={14} /> Cancel edit
            </button>
          )}
        </div>

        {formError && <p role="alert" className="mb-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{formError}</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="g-kind" className="mb-1 block text-sm font-medium text-ink">Type</label>
            <select id="g-kind" value={form.kind} onChange={(event) => set("kind", event.target.value)} className={inputClass}>
              <option value="faq">FAQ (question and answer)</option>
              <option value="guide">Guide (short article)</option>
            </select>
          </div>

          <div>
            <label htmlFor="g-category" className="mb-1 block text-sm font-medium text-ink">Category</label>
            <input
              id="g-category"
              value={form.category}
              onChange={(event) => set("category", event.target.value)}
              maxLength={60}
              list="guidance-categories"
              className={inputClass}
              placeholder="e.g. Applications"
            />
            <datalist id="guidance-categories">
              {data.categories.map((name) => <option key={name} value={name} />)}
            </datalist>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="g-title" className="mb-1 block text-sm font-medium text-ink">
              {isFaq ? "Question *" : "Title *"}
            </label>
            <input
              id="g-title"
              value={form.title}
              onChange={(event) => set("title", event.target.value)}
              maxLength={200}
              className={inputClass}
              placeholder={isFaq ? "e.g. What documents do I need for a master's application?" : "e.g. How to choose a scholarship"}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="g-body" className="mb-1 block text-sm font-medium text-ink">
              {isFaq ? "Answer *" : "Content *"}
            </label>
            <textarea
              id="g-body"
              value={form.body}
              onChange={(event) => set("body", event.target.value)}
              rows={7}
              maxLength={10000}
              className={inputClass}
              placeholder={isFaq ? "A clear, practical answer. Always mention checking the official source." : "Write the guide. A blank line starts a new paragraph."}
            />
            <p className="mt-1 text-xs text-ink-muted">A blank line or a new line starts a new paragraph.</p>
          </div>

          <fieldset className="rounded-lg border border-line p-3 sm:col-span-2">
            <legend className="px-1 text-sm font-medium text-ink">Bangla version (optional)</legend>
            <p className="mb-3 text-xs text-ink-muted">Shown on the Bangla site. A field left empty shows the English text.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="g-bn-title" className="mb-1 block text-sm font-medium text-ink">{isFaq ? "Question in Bangla" : "Title in Bangla"}</label>
                <input id="g-bn-title" lang="bn" value={form.bnTitle} onChange={(event) => set("bnTitle", event.target.value)} maxLength={200} className={inputClass} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="g-bn-body" className="mb-1 block text-sm font-medium text-ink">{isFaq ? "Answer in Bangla" : "Content in Bangla"}</label>
                <textarea id="g-bn-body" lang="bn" value={form.bnBody} onChange={(event) => set("bnBody", event.target.value)} rows={5} maxLength={10000} className={inputClass} />
              </div>
              <div>
                <label htmlFor="g-bn-category" className="mb-1 block text-sm font-medium text-ink">Category in Bangla</label>
                <input id="g-bn-category" lang="bn" value={form.bnCategory} onChange={(event) => set("bnCategory", event.target.value)} maxLength={60} className={inputClass} />
              </div>
            </div>
          </fieldset>

          <div>
            <label htmlFor="g-order" className="mb-1 block text-sm font-medium text-ink">Sort order</label>
            <input
              id="g-order"
              type="number"
              min="0"
              max="999"
              value={form.order}
              onChange={(event) => set("order", event.target.value)}
              className={inputClass}
            />
          </div>

          <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink">
            <input
              type="checkbox"
              checked={form.isPublished}
              onChange={(event) => set("isPublished", event.target.checked)}
              className="h-4 w-4 rounded border-line text-brand focus:ring-lavender"
            />
            Published (visible on the public page)
          </label>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button type="submit" disabled={saving} className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60">
            {saving ? "Saving..." : editingId ? "Save changes" : "Add entry"}
          </button>
        </div>
      </form>

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="g-filter-kind" className="mb-1 block text-xs font-medium text-ink-muted">Type</label>
          <select
            id="g-filter-kind"
            value={kindFilter}
            onChange={(event) => { setKindFilter(event.target.value); setPage(1); }}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink outline-none focus:border-brand-text"
          >
            <option value="">All types</option>
            <option value="faq">FAQs</option>
            <option value="guide">Guides</option>
          </select>
        </div>

        {data.categories.length > 0 && (
          <div>
            <label htmlFor="g-filter-category" className="mb-1 block text-xs font-medium text-ink-muted">Category</label>
            <select
              id="g-filter-category"
              value={categoryFilter}
              onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }}
              className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink outline-none focus:border-brand-text"
            >
              <option value="">All categories</option>
              {data.categories.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* List */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-4 py-3">
          <h2 className="font-sans text-base font-semibold text-ink">All entries ({total})</h2>
        </div>

        {loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, index) => <div key={index} className="h-12 animate-pulse rounded bg-line" />)}
          </div>
        ) : entries.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink-muted">
            {query || kindFilter || categoryFilter ? "No entries match these filters." : "No entries yet. Add your first one above."}
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {entries.map((entry) => (
              <li key={entry._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                    {entry.title}
                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-text">
                      {entry.kind === "faq" ? "FAQ" : "Guide"}
                    </span>
                    <span className="rounded-full bg-line px-2 py-0.5 text-[11px] font-medium text-ink-muted">
                      {entry.category || "General"}
                    </span>
                    {!entry.isPublished && (
                      <span className="rounded-full bg-line px-2 py-0.5 text-[11px] font-medium text-ink-muted">Draft</span>
                    )}
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    {`order ${entry.order}`}
                    {` · updated ${formatDate(entry.updatedAt)}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button onClick={() => startEdit(entry)} aria-label={`Edit ${entry.title}`} className="rounded-lg p-2 text-ink-muted transition hover:bg-brand-soft hover:text-brand-text">
                    <Pencil size={16} />
                  </button>
                  <button onClick={() => setToDelete(entry)} aria-label={`Delete ${entry.title}`} className="rounded-lg p-2 text-danger-text transition hover:bg-danger-bg">
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            onClick={() => setPage((current) => Math.max(current - 1, 1))}
            disabled={page <= 1 || loading}
            className="rounded-lg border border-line px-3 py-1.5 text-ink transition hover:bg-brand-soft disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-ink-muted">Page {page} of {pages}</span>
          <button
            onClick={() => setPage((current) => Math.min(current + 1, pages))}
            disabled={page >= pages || loading}
            className="rounded-lg border border-line px-3 py-1.5 text-ink transition hover:bg-brand-soft disabled:opacity-50"
          >
            Next
          </button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete entry?"
        message={toDelete ? `"${toDelete.title}" will be removed. This cannot be undone.` : ""}
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
