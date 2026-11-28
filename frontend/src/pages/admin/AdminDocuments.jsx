import { useEffect, useState } from "react";
import { Pencil, Search, Trash2, X } from "lucide-react";
import { api } from "../../lib/api";
import ConfirmDialog from "../../components/ConfirmDialog";
import DocumentPicker from "../../components/admin/DocumentPicker";
import { fileFormatLabel, formatFileSize } from "../../lib/formatFile";

const emptyForm = { title: "", description: "", category: "", order: 0, isActive: true, file: null };

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function AdminDocuments() {
  const [data, setData] = useState({ documents: [], total: 0, page: 1, pages: 1, categories: [] });
  const [search, setSearch] = useState("");   // what is typed in the box
  const [query, setQuery] = useState("");     // what we actually send (after a short pause)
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

  // Load the list whenever the page, search, category filter or reloadKey changes.
  useEffect(() => {
    let ignore = false;

    async function loadDocuments() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page });
        if (query) params.set("search", query);
        if (categoryFilter) params.set("category", categoryFilter);
        const result = await api(`/admin/documents?${params}`);
        if (!ignore) setData(result);
      } catch (err) {
        if (!ignore) setError(err.message);
      }
      if (!ignore) setLoading(false);
    }

    loadDocuments();
    return () => { ignore = true; };
  }, [page, query, categoryFilter, reloadKey]);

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

  const startEdit = (doc) => {
    setEditingId(doc._id);
    setForm({
      title: doc.title,
      description: doc.description || "",
      category: doc.category || "",
      order: doc.order ?? 0,
      isActive: doc.isActive,
      file: {
        fileUrl: doc.fileUrl,
        fileName: doc.fileName,
        fileSize: doc.fileSize,
        fileType: doc.fileType,
      },
    });
    setFormError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (form.title.trim().length < 3) return setFormError("Title must be at least 3 characters");
    if (!form.file?.fileUrl) return setFormError("Please upload a PDF, DOC or DOCX file");

    setSaving(true);
    try {
      const body = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category.trim() || "General",
        order: Number(form.order) || 0,
        isActive: form.isActive,
        fileUrl: form.file.fileUrl,
        fileName: form.file.fileName,
        fileSize: form.file.fileSize,
        fileType: form.file.fileType,
      };
      await api(editingId ? `/admin/documents/${editingId}` : "/admin/documents", {
        method: editingId ? "PUT" : "POST",
        body,
      });
      setNotice(editingId ? "Template updated." : "Template added.");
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
      await api(`/admin/documents/${toDelete._id}`, { method: "DELETE" });
      if (editingId === toDelete._id) resetForm();
      setNotice("Template deleted.");
      setToDelete(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    }
    setDeleting(false);
  };

  const { documents, total, pages } = data;

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Document templates</h1>
          <p className="text-sm text-ink-muted">
            {total} {total === 1 ? "template" : "templates"}
            {query && ` matching "${query}"`}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="document-search" className="sr-only">Search templates</label>
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            id="document-search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by title or file name"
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
          <h2 className="font-sans text-base font-semibold text-ink">{editingId ? "Edit template" : "New template"}</h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
              <X size={14} /> Cancel edit
            </button>
          )}
        </div>

        {formError && <p role="alert" className="mb-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{formError}</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="d-title" className="mb-1 block text-sm font-medium text-ink">Title *</label>
            <input
              id="d-title"
              value={form.title}
              onChange={(event) => set("title", event.target.value)}
              maxLength={120}
              className={inputClass}
              placeholder="e.g. Statement of Purpose template"
            />
          </div>

          <div>
            <label htmlFor="d-category" className="mb-1 block text-sm font-medium text-ink">Category</label>
            <input
              id="d-category"
              value={form.category}
              onChange={(event) => set("category", event.target.value)}
              maxLength={60}
              list="document-categories"
              className={inputClass}
              placeholder="e.g. Statements"
            />
            <datalist id="document-categories">
              {data.categories.map((name) => <option key={name} value={name} />)}
            </datalist>
          </div>

          <div>
            <label htmlFor="d-order" className="mb-1 block text-sm font-medium text-ink">Sort order</label>
            <input
              id="d-order"
              type="number"
              min="0"
              max="999"
              value={form.order}
              onChange={(event) => set("order", event.target.value)}
              className={inputClass}
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="d-description" className="mb-1 block text-sm font-medium text-ink">Description</label>
            <textarea
              id="d-description"
              value={form.description}
              onChange={(event) => set("description", event.target.value)}
              rows={2}
              maxLength={2000}
              className={inputClass}
              placeholder="What is this template for, and when should an applicant use it?"
            />
          </div>

          <div className="sm:col-span-2">
            <DocumentPicker value={form.file} onChange={(file) => set("file", file)} label="Template file" required hint="PDF, DOC or DOCX, up to 10 MB. The file is stored on the server." />
          </div>

          <label className="flex items-center gap-2 text-sm text-ink sm:col-span-2">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => set("isActive", event.target.checked)}
              className="h-4 w-4 rounded border-line text-brand focus:ring-lavender"
            />
            Show this template on the public documents page
          </label>
        </div>

        <div className="mt-4 flex justify-end gap-2">
          <button type="submit" disabled={saving} className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60">
            {saving ? "Saving..." : editingId ? "Save changes" : "Add template"}
          </button>
        </div>
      </form>

      {/* Category filter */}
      {data.categories.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <label htmlFor="d-filter" className="text-sm text-ink-muted">Category</label>
          <select
            id="d-filter"
            value={categoryFilter}
            onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink outline-none focus:border-brand-text"
          >
            <option value="">All categories</option>
            {data.categories.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </div>
      )}

      {/* List */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-4 py-3">
          <h2 className="font-sans text-base font-semibold text-ink">All templates ({total})</h2>
        </div>

        {loading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 4 }).map((_, index) => <div key={index} className="h-12 animate-pulse rounded bg-line" />)}
          </div>
        ) : documents.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink-muted">
            {query || categoryFilter ? "No templates match these filters." : "No templates yet. Add your first one above."}
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {documents.map((doc) => (
              <li key={doc._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                    {doc.title}
                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-text">
                      {doc.category || "General"}
                    </span>
                    {!doc.isActive && (
                      <span className="rounded-full bg-line px-2 py-0.5 text-[11px] font-medium text-ink-muted">Hidden</span>
                    )}
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    {doc.fileName} · {fileFormatLabel(doc.fileType, doc.fileName)}
                    {formatFileSize(doc.fileSize) && ` · ${formatFileSize(doc.fileSize)}`}
                    {` · order ${doc.order}`}
                    {` · updated ${formatDate(doc.updatedAt)}`}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button onClick={() => startEdit(doc)} aria-label={`Edit ${doc.title}`} className="rounded-lg p-2 text-ink-muted transition hover:bg-brand-soft hover:text-brand-text">
                    <Pencil size={16} />
                  </button>
                  <button onClick={() => setToDelete(doc)} aria-label={`Delete ${doc.title}`} className="rounded-lg p-2 text-danger-text transition hover:bg-danger-bg">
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
        title="Delete template?"
        message={toDelete ? `"${toDelete.title}" and its uploaded file will be removed. This cannot be undone.` : ""}
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
