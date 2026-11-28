import { useCallback, useEffect, useState } from "react";
import { Trash2, Pencil, X } from "lucide-react";
import { api } from "../../lib/api";
import ConfirmDialog from "../../components/ConfirmDialog";

const emptyForm = { name: "", kind: "category", description: "", icon: "graduation-cap", order: 99, filterValue: "" };
const kindOptions = [
  { value: "category", label: "Category (stored on opportunities)" },
  { value: "degree", label: "Degree level (a filter shortcut)" },
  { value: "funding", label: "Funding (a filter shortcut)" },
];

const inputClass = "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

export default function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await api("/admin/categories");
      setCategories(data.categories);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => { Promise.resolve().then(load); }, [load]);

  const resetForm = () => { setForm(emptyForm); setEditingId(null); setFormError(""); };
  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const startEdit = (c) => {
    setEditingId(c._id);
    setForm({ name: c.name, kind: c.kind, description: c.description || "", icon: c.icon || "", order: c.order ?? 99, filterValue: c.filterValue || "" });
    setFormError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (form.name.trim().length < 2) return setFormError("Name must be at least 2 characters");
    setSaving(true);
    try {
      await api(editingId ? `/admin/categories/${editingId}` : "/admin/categories", {
        method: editingId ? "PUT" : "POST",
        body: { ...form, order: Number(form.order) || 0 },
      });
      resetForm();
      await load();
    } catch (err) {
      setFormError(err.message);
    }
    setSaving(false);
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api(`/admin/categories/${toDelete._id}`, { method: "DELETE" });
      if (editingId === toDelete._id) resetForm();
      setToDelete(null);
      await load();
    } catch (err) {
      setError(err.message);
      setToDelete(null);
    }
    setDeleting(false);
  };

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold text-ink">Categories</h1>
        <p className="text-sm text-ink-muted">Manage the categories, degree levels and funding labels used across GLOBENTRA.</p>
      </div>

      {error && (
        <div role="alert" className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{error}</span>
          <button onClick={() => { setError(""); load(); }} className="font-semibold underline">Try again</button>
        </div>
      )}

      {/* Create / edit form */}
      <form onSubmit={handleSubmit} noValidate className="mb-6 rounded-xl border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-sans text-base font-semibold text-ink">{editingId ? "Edit category" : "New category"}</h2>
          {editingId && (
            <button type="button" onClick={resetForm} className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
              <X size={14} /> Cancel edit
            </button>
          )}
        </div>

        {formError && <p role="alert" className="mb-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{formError}</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="c-name" className="mb-1 block text-sm font-medium text-ink">Name *</label>
            <input id="c-name" name="name" value={form.name} onChange={handleChange} maxLength={60} className={inputClass} placeholder="e.g. Scholarships" />
          </div>
          <div>
            <label htmlFor="c-kind" className="mb-1 block text-sm font-medium text-ink">Kind</label>
            <select id="c-kind" name="kind" value={form.kind} onChange={handleChange} className={inputClass}>
              {kindOptions.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="c-icon" className="mb-1 block text-sm font-medium text-ink">Icon name</label>
            <input id="c-icon" name="icon" value={form.icon} onChange={handleChange} maxLength={40} className={inputClass} placeholder="graduation-cap" />
          </div>
          <div>
            <label htmlFor="c-order" className="mb-1 block text-sm font-medium text-ink">Sort order</label>
            <input id="c-order" name="order" type="number" value={form.order} onChange={handleChange} className={inputClass} />
          </div>
          {form.kind !== "category" && (
            <div className="sm:col-span-2">
              <label htmlFor="c-filter" className="mb-1 block text-sm font-medium text-ink">Filter value</label>
              <input id="c-filter" name="filterValue" value={form.filterValue} onChange={handleChange} maxLength={40} className={inputClass} placeholder="e.g. bachelor / master / phd / fully-funded" />
            </div>
          )}
          <div className="sm:col-span-2">
            <label htmlFor="c-desc" className="mb-1 block text-sm font-medium text-ink">Description</label>
            <textarea id="c-desc" name="description" value={form.description} onChange={handleChange} rows={2} maxLength={200} className={inputClass} />
          </div>
        </div>

        <div className="mt-3 flex justify-end gap-2">
          <button type="submit" disabled={saving} className="rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60">
            {saving ? "Saving..." : editingId ? "Save changes" : "Add category"}
          </button>
        </div>
      </form>

      {/* List */}
      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-4 py-3">
          <h2 className="font-sans text-base font-semibold text-ink">All categories ({categories.length})</h2>
        </div>
        {loading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded bg-line" />)}</div>
        ) : categories.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink-muted">No categories yet. Add your first one above.</p>
        ) : (
          <ul className="divide-y divide-line">
            {categories.map((c) => (
              <li key={c._id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-sm font-medium text-ink">
                    {c.name}
                    <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand-text">{c.kind}</span>
                  </p>
                  <p className="truncate text-xs text-ink-muted">/{c.slug} · {c.count} in use</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button onClick={() => startEdit(c)} aria-label={`Edit ${c.name}`} className="rounded-lg p-2 text-ink-muted transition hover:bg-brand-soft hover:text-brand-text">
                    <Pencil size={16} />
                  </button>
                  <button onClick={() => setToDelete(c)} aria-label={`Delete ${c.name}`} className="rounded-lg p-2 text-danger-text transition hover:bg-danger-bg">
                    <Trash2 size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete category?"
        message={toDelete ? `“${toDelete.name}” will be removed. Categories still used by opportunities cannot be deleted.` : ""}
        confirmLabel="Delete"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}