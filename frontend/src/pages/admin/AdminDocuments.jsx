import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import {
  BookOpen,
  ClipboardCheck,
  Download,
  Eye,
  EyeOff,
  FileText,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api, assetUrl } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import DocumentPicker from "../../components/admin/DocumentPicker";
import DocumentRequestsPanel from "../../components/admin/DocumentRequestsPanel";
import TemplateDetailsDialog from "../../components/TemplateDetailsDialog";
import { fileFormatLabel, formatFileSize } from "../../lib/formatFile";
import {
  defaultCategoryByType,
  documentTypeLabels,
  documentTypeOptions,
  purposeLabels,
  purposeOptions,
} from "../../lib/documentOptions";

const emptyForm = {
  title: "",
  description: "",
  documentType: "cv",
  purpose: "scholarship",
  category: "CV & Resume",
  versionLabel: "2026 Edition",
  guidelinesText: "",
  order: 0,
  isActive: true,
  isFeatured: false,
  file: null,
};

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function AdminDocuments() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "requests" ? "requests" : "templates";

  const [data, setData] = useState({
    documents: [],
    total: 0,
    page: 1,
    pages: 1,
    categories: [],
    summary: { totalAll: 0, active: 0, hidden: 0, byType: {}, byPurpose: {} },
  });
  const [requestCounts, setRequestCounts] = useState(null);

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [purposeFilter, setPurposeFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [formError, setFormError] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null); // template whose details & preview are open
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState("");

  const switchTab = (tab) => {
    setSearchParams(tab === "requests" ? { tab: "requests" } : {});
  };

  // Load pending review badge count once so both tabs show live numbers.
  useEffect(() => {
    let ignore = false;
    api("/admin/document-requests?page=1")
      .then((res) => {
        if (!ignore && res.counts) setRequestCounts(res.counts);
      })
      .catch(() => {});
    return () => { ignore = true; };
  }, []);

  const handleRequestCounts = useCallback((counts) => {
    setRequestCounts(counts);
  }, []);

  // DEBOUNCE: wait 350ms after the last keystroke before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  // Load templates list whenever filters or page change.
  useEffect(() => {
    if (activeTab !== "templates") return;
    let ignore = false;

    async function loadDocuments() {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({ page });
        if (query) params.set("search", query);
        if (typeFilter) params.set("documentType", typeFilter);
        if (purposeFilter) params.set("purpose", purposeFilter);
        if (categoryFilter) params.set("category", categoryFilter);
        if (statusFilter) params.set("status", statusFilter);
        const result = await api(`/admin/documents?${params}`);
        if (!ignore) setData(result);
      } catch (err) {
        if (!ignore) setError(err.message);
      }
      if (!ignore) setLoading(false);
    }

    loadDocuments();
    return () => { ignore = true; };
  }, [activeTab, page, query, typeFilter, purposeFilter, categoryFilter, statusFilter, reloadKey]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const set = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const handleDocTypeChange = (nextType) => {
    setForm((current) => {
      const prevDefault = defaultCategoryByType[current.documentType];
      const shouldSyncCategory = !current.category || current.category === prevDefault;
      return {
        ...current,
        documentType: nextType,
        category: shouldSyncCategory ? defaultCategoryByType[nextType] || "General" : current.category,
      };
    });
  };

  const resetForm = ({ close = true } = {}) => {
    setForm(emptyForm);
    setEditingId(null);
    setFormError("");
    if (close) setFormOpen(false);
  };

  const startEdit = (doc) => {
    setEditingId(doc._id);
    setForm({
      title: doc.title,
      description: doc.description || "",
      documentType: doc.documentType || "other",
      purpose: doc.purpose || "general",
      category: doc.category || defaultCategoryByType[doc.documentType] || "General",
      versionLabel: doc.versionLabel || "2026 Edition",
      guidelinesText: Array.isArray(doc.guidelines) ? doc.guidelines.join("\n") : "",
      order: doc.order ?? 0,
      isActive: doc.isActive,
      isFeatured: Boolean(doc.isFeatured),
      file: {
        fileUrl: doc.fileUrl,
        fileName: doc.fileName,
        fileSize: doc.fileSize,
        fileType: doc.fileType,
      },
    });
    setFormError("");
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");

    if (form.title.trim().length < 3) return setFormError("Title must be at least 3 characters");
    if (!form.file?.fileUrl) return setFormError("Please upload a PDF, DOC or DOCX file");

    const guidelines = form.guidelinesText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      const body = {
        title: form.title.trim(),
        description: form.description.trim(),
        documentType: form.documentType,
        purpose: form.purpose,
        category: form.category.trim() || defaultCategoryByType[form.documentType] || "General",
        versionLabel: form.versionLabel.trim() || "2026 Edition",
        guidelines,
        order: Number(form.order) || 0,
        isActive: form.isActive,
        isFeatured: form.isFeatured,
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
      resetForm({ close: true });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setFormError(err.message);
    }
    setSaving(false);
  };

  const toggleActive = async (doc) => {
    setTogglingId(doc._id);
    try {
      await api(`/admin/documents/${doc._id}`, {
        method: "PUT",
        body: { isActive: !doc.isActive },
      });
      setNotice(doc.isActive ? `"${doc.title}" hidden from public site.` : `"${doc.title}" is now visible on public site.`);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err.message);
    }
    setTogglingId(null);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/admin/documents/${toDelete._id}`, { method: "DELETE" });
      if (editingId === toDelete._id) resetForm({ close: true });
      setNotice("Template deleted.");
      setToDelete(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    }
    setDeleting(false);
  };

  const { documents, total, pages, summary } = data;
  const hasFilters = Boolean(query || typeFilter || purposeFilter || categoryFilter || statusFilter);
  const purposesCovered = Object.keys(summary?.byPurpose || {}).length;

  return (
    <div>
      {/* Header + Primary Action */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Documents &amp; Templates</h1>
          <p className="text-sm text-ink-muted">
            Manage category-wise templates (CV, SOP, LOR &amp; more) and review user document requests.
          </p>
        </div>

        {activeTab === "templates" && (
          <button
            type="button"
            onClick={() => {
              if (formOpen && !editingId) {
                resetForm({ close: true });
              } else {
                resetForm({ close: false });
                setFormOpen(true);
              }
            }}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover"
          >
            {formOpen && !editingId ? <X size={16} /> : <Plus size={16} />}
            {formOpen && !editingId ? "Close form" : "Add template"}
          </button>
        )}
      </div>

      {/* Module Tabs */}
      <div role="tablist" aria-label="Document admin sections" className="mb-5 flex flex-wrap gap-2 border-b border-line pb-3">
        <button
          role="tab"
          aria-selected={activeTab === "templates"}
          onClick={() => switchTab("templates")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === "templates"
              ? "bg-brand text-white"
              : "bg-surface text-ink-muted hover:bg-brand-soft hover:text-ink"
          }`}
        >
          <FileText size={16} aria-hidden="true" />
          Templates Library
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              activeTab === "templates" ? "bg-white/20 text-white" : "bg-brand-soft text-brand-text"
            }`}
          >
            {summary?.totalAll ?? total}
          </span>
        </button>

        <button
          role="tab"
          aria-selected={activeTab === "requests"}
          onClick={() => switchTab("requests")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === "requests"
              ? "bg-brand text-white"
              : "bg-surface text-ink-muted hover:bg-brand-soft hover:text-ink"
          }`}
        >
          <ClipboardCheck size={16} aria-hidden="true" />
          Check, Correction &amp; Make Requests
          {requestCounts && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === "requests" ? "bg-white/20 text-white" : "bg-warm text-[#282333]"
              }`}
            >
              {requestCounts.pending > 0 ? `${requestCounts.pending} pending` : requestCounts.total}
            </span>
          )}
        </button>
      </div>

      {activeTab === "requests" ? (
        <DocumentRequestsPanel onCountsChange={handleRequestCounts} />
      ) : (
        <>
          {/* Summary cards */}
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-line bg-surface p-3.5">
              <p className="text-xs text-ink-muted">Total templates</p>
              <p className="mt-1 font-display text-2xl font-semibold text-ink">{summary?.totalAll ?? 0}</p>
            </div>
            <div className="rounded-xl border border-line bg-surface p-3.5">
              <p className="text-xs text-ink-muted">Active on public site</p>
              <p className="mt-1 font-display text-2xl font-semibold text-brand-text">{summary?.active ?? 0}</p>
            </div>
            <div className="rounded-xl border border-line bg-surface p-3.5">
              <p className="text-xs text-ink-muted">Hidden drafts</p>
              <p className="mt-1 font-display text-2xl font-semibold text-ink">{summary?.hidden ?? 0}</p>
            </div>
            <div className="rounded-xl border border-line bg-surface p-3.5">
              <p className="text-xs text-ink-muted">Purposes covered</p>
              <p className="mt-1 font-display text-2xl font-semibold text-ink">{purposesCovered}</p>
            </div>
          </div>

          {notice && (
            <div role="status" className="mb-4 rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand-text">
              {notice}
            </div>
          )}

          {error && (
            <div role="alert" className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
              <span>{error}</span>
              <button onClick={() => { setError(""); setReloadKey((key) => key + 1); }} className="font-semibold underline">
                Try again
              </button>
            </div>
          )}

          {/* Create / edit form */}
          {formOpen && (
            <form onSubmit={handleSubmit} noValidate className="mb-6 rounded-xl border border-line bg-surface p-5">
              <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
                <h2 className="font-sans text-base font-semibold text-ink">
                  {editingId ? "Edit template" : "New document template"}
                </h2>
                <button
                  type="button"
                  onClick={() => resetForm({ close: true })}
                  className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink"
                >
                  <X size={14} /> {editingId ? "Cancel edit" : "Close"}
                </button>
              </div>

              {formError && (
                <p role="alert" className="mb-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
                  {formError}
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="d-title" className="mb-1 block text-sm font-medium text-ink">Title *</label>
                  <input
                    id="d-title"
                    value={form.title}
                    onChange={(event) => set("title", event.target.value)}
                    maxLength={120}
                    className={inputClass}
                    placeholder="e.g. Scholarship Statement of Purpose (SOP) Template"
                  />
                </div>

                <div>
                  <label htmlFor="d-type" className="mb-1 block text-sm font-medium text-ink">Document type *</label>
                  <select
                    id="d-type"
                    value={form.documentType}
                    onChange={(event) => handleDocTypeChange(event.target.value)}
                    className={inputClass}
                  >
                    {documentTypeOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="d-purpose" className="mb-1 block text-sm font-medium text-ink">Target purpose *</label>
                  <select
                    id="d-purpose"
                    value={form.purpose}
                    onChange={(event) => set("purpose", event.target.value)}
                    className={inputClass}
                  >
                    {purposeOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="d-category" className="mb-1 block text-sm font-medium text-ink">Display category</label>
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

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="d-version" className="mb-1 block text-sm font-medium text-ink">Edition / version</label>
                    <input
                      id="d-version"
                      value={form.versionLabel}
                      onChange={(event) => set("versionLabel", event.target.value)}
                      maxLength={40}
                      className={inputClass}
                      placeholder="2026 Edition"
                    />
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
                  <label htmlFor="d-guidelines" className="mb-1 block text-sm font-medium text-ink">
                    Guidelines &amp; review checklist (one per line)
                  </label>
                  <textarea
                    id="d-guidelines"
                    value={form.guidelinesText}
                    onChange={(event) => set("guidelinesText", event.target.value)}
                    rows={3}
                    className={inputClass}
                    placeholder={"Keep to 1–2 pages max\nInclude exact CGPA and grading scale\nTailor paragraph 4 to target faculty"}
                  />
                </div>

                <div className="sm:col-span-2">
                  <DocumentPicker
                    value={form.file}
                    onChange={(file) => set("file", file)}
                    label="Template file"
                    required
                    hint="PDF, DOC or DOCX, up to 10 MB. The file is stored on the server."
                  />
                </div>

                <div className="flex flex-wrap gap-5 sm:col-span-2">
                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(event) => set("isActive", event.target.checked)}
                      className="h-4 w-4 rounded border-line text-brand focus:ring-lavender"
                    />
                    Show on public documents page
                  </label>

                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input
                      type="checkbox"
                      checked={form.isFeatured}
                      onChange={(event) => set("isFeatured", event.target.checked)}
                      className="h-4 w-4 rounded border-line text-brand focus:ring-lavender"
                    />
                    Feature as recommended starter
                  </label>
                </div>
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
                >
                  {saving ? "Saving..." : editingId ? "Save changes" : "Add template"}
                </button>
              </div>
            </form>
          )}

          {/* Filters */}
          <div className="mb-4 grid gap-3 rounded-xl border border-line bg-surface p-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <label htmlFor="document-search" className="sr-only">Search templates</label>
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                id="document-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by title, category or file name"
                className={`${inputClass} pl-9 pr-8`}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <select
              aria-label="Filter by document type"
              value={typeFilter}
              onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
              className={inputClass}
            >
              <option value="">All document types</option>
              {documentTypeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>

            <select
              aria-label="Filter by purpose"
              value={purposeFilter}
              onChange={(e) => { setPurposeFilter(e.target.value); setPage(1); }}
              className={inputClass}
            >
              <option value="">All purposes</option>
              {purposeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className={inputClass}
            >
              <option value="">All visibility</option>
              <option value="active">Active (public)</option>
              <option value="hidden">Hidden (draft)</option>
            </select>
          </div>

          {/* List */}
          <div className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <h2 className="font-sans text-base font-semibold text-ink">
                Templates ({total})
              </h2>
              <div className="flex items-center gap-3">
                {data.categories.length > 1 && (
                  <select
                    aria-label="Filter by category group"
                    value={categoryFilter}
                    onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
                    className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs text-ink outline-none focus:border-brand-text"
                  >
                    <option value="">All groups</option>
                    {data.categories.map((name) => (
                      <option key={name} value={name}>{name}</option>
                    ))}
                  </select>
                )}
                {hasFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setQuery("");
                      setTypeFilter("");
                      setPurposeFilter("");
                      setCategoryFilter("");
                      setStatusFilter("");
                      setPage(1);
                    }}
                    className="text-xs font-semibold text-brand-text hover:underline"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <div className="space-y-2 p-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="h-14 animate-pulse rounded bg-line" />
                ))}
              </div>
            ) : documents.length === 0 ? (
              <p className="p-6 text-center text-sm text-ink-muted">
                {hasFilters
                  ? "No templates match these filters."
                  : "No templates yet. Click \"Add template\" above or run the template seed script."}
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {documents.map((doc) => (
                  <li key={doc._id} className="relative flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3.5 hover:bg-page/40">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Tapping anywhere on the row opens the details and a preview (the button covers the row). */}
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="text-left text-sm font-semibold text-ink after:absolute after:inset-0 hover:text-brand-text focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-brand"
                        >
                          {doc.title}
                        </button>
                        <Badge tone="brand">
                          {documentTypeLabels[doc.documentType] || doc.documentType || "Template"}
                        </Badge>
                        <Badge tone="warm">
                          {purposeLabels[doc.purpose] || doc.purpose || "General"}
                        </Badge>
                        {doc.versionLabel && (
                          <Badge tone="muted">{doc.versionLabel}</Badge>
                        )}
                        {doc.isFeatured && (
                          <Badge tone="brand">
                            <Sparkles size={11} aria-hidden="true" /> Starter
                          </Badge>
                        )}
                        {!doc.isActive && <Badge tone="muted">Hidden</Badge>}
                      </div>

                      {doc.description && (
                        <p className="mt-1 line-clamp-1 text-xs text-ink-muted">{doc.description}</p>
                      )}

                      <p className="mt-1 truncate text-xs text-ink-muted">
                        {doc.category || "General"} · {doc.fileName} ·{" "}
                        {fileFormatLabel(doc.fileType, doc.fileName)}
                        {formatFileSize(doc.fileSize) && ` · ${formatFileSize(doc.fileSize)}`}
                        {Array.isArray(doc.guidelines) && doc.guidelines.length > 0 &&
                          ` · ${doc.guidelines.length} checklist items`}
                        {` · order ${doc.order} · updated ${formatDate(doc.updatedAt)}`}
                      </p>
                    </div>

                    <div className="relative z-10 flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(doc)}
                        aria-label={`Preview ${doc.title}`}
                        title="Details & preview"
                        className="rounded-lg p-2 text-ink-muted transition hover:bg-brand-soft hover:text-brand-text"
                      >
                        <BookOpen size={16} />
                      </button>
                      <a
                        href={assetUrl(doc.fileUrl)}
                        download={doc.fileName}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Download ${doc.title}`}
                        title="Download template"
                        className="rounded-lg p-2 text-ink-muted transition hover:bg-brand-soft hover:text-brand-text"
                      >
                        <Download size={16} />
                      </a>
                      <button
                        type="button"
                        onClick={() => toggleActive(doc)}
                        disabled={togglingId === doc._id}
                        aria-label={doc.isActive ? `Hide ${doc.title}` : `Show ${doc.title}`}
                        title={doc.isActive ? "Hide from public site" : "Show on public site"}
                        className="rounded-lg p-2 text-ink-muted transition hover:bg-brand-soft hover:text-brand-text disabled:opacity-50"
                      >
                        {doc.isActive ? <Eye size={16} /> : <EyeOff size={16} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(doc)}
                        aria-label={`Edit ${doc.title}`}
                        title="Edit template"
                        className="rounded-lg p-2 text-ink-muted transition hover:bg-brand-soft hover:text-brand-text"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setToDelete(doc)}
                        aria-label={`Delete ${doc.title}`}
                        title="Delete template"
                        className="rounded-lg p-2 text-danger-text transition hover:bg-danger-bg"
                      >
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

          {previewDoc && (
            <TemplateDetailsDialog
              doc={previewDoc}
              onClose={() => setPreviewDoc(null)}
              extraActions={
                <button
                  type="button"
                  onClick={() => { const doc = previewDoc; setPreviewDoc(null); startEdit(doc); }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-brand-text px-3 py-1.5 text-xs font-semibold text-brand-text hover:bg-brand-soft"
                >
                  <Pencil size={14} aria-hidden="true" /> Edit
                </button>
              }
            />
          )}
        </>
      )}
    </div>
  );
}
