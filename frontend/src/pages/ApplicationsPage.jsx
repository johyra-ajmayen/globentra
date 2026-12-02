import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import {
  CheckCircle2, ChevronDown, ChevronUp, Circle, ExternalLink, ListChecks, Loader2, Plus, Trash2, X,
} from "lucide-react";
import { api } from "../lib/api";
import Badge from "../components/Badge";
import ConfirmDialog from "../components/ConfirmDialog";
import AddToCalendarButton from "../components/AddToCalendarButton";
import { deadlineInfo, formatDate } from "../lib/opportunityOptions";
import {
  ACTIVE_APPLICATION_STATUSES, FINAL_APPLICATION_STATUSES,
  applicationStatusLabels, applicationStatusOptions, applicationStatusTone,
} from "../lib/applicationOptions";

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";
const labelClass = "mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted";

// A stored date -> "YYYY-MM-DD" for <input type="date"> (deadlines are dates without a time, in UTC).
const toDateInput = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : "");

// Order: still working on it (nearest deadline first), then waiting for an answer, then finished.
function sortApplications(list) {
  const group = (a) => (ACTIVE_APPLICATION_STATUSES.includes(a.status) ? 0 : FINAL_APPLICATION_STATUSES.includes(a.status) ? 2 : 1);
  const time = (d) => (d ? new Date(d).getTime() : Infinity);
  return [...list].sort((a, b) =>
    group(a) - group(b) ||
    time(a.deadline) - time(b.deadline) ||
    new Date(b.updatedAt) - new Date(a.updatedAt)
  );
}

// ─── Add (custom) application dialog ────────────────────────────────────────

function AddApplicationDialog({ open, onClose, onCreated }) {
  const ref = useRef(null);
  const empty = { title: "", organization: "", country: "", link: "", deadline: "", status: "planning" };
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = ref.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  function close() {
    if (saving) return;
    setForm(empty);
    setError("");
    onClose();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (form.title.trim().length < 2) return setError("Please enter the programme or scholarship name.");
    setSaving(true);
    try {
      const data = await api("/applications", {
        method: "POST",
        body: { ...form, title: form.title.trim(), deadline: form.deadline || null },
      });
      setForm(empty);
      onCreated(data.application);
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby="add-application-title"
      onCancel={(e) => { e.preventDefault(); close(); }}
      className="m-auto max-h-[calc(100vh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-black/50"
    >
      <form onSubmit={handleSubmit} className="p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="add-application-title" className="text-base font-semibold text-ink">Add an application</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              For programmes not listed on GLOBENTRA. For listed ones, use "Track my application" on the opportunity page.
            </p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="rounded-lg p-1.5 text-ink-muted hover:bg-line">
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="app-title" className={labelClass}>Programme or scholarship *</label>
            <input id="app-title" value={form.title} onChange={set("title")} maxLength={150} required className={inputClass} placeholder="e.g. MEXT Scholarship 2027" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="app-org" className={labelClass}>Organization</label>
              <input id="app-org" value={form.organization} onChange={set("organization")} maxLength={150} className={inputClass} placeholder="University / provider" />
            </div>
            <div>
              <label htmlFor="app-country" className={labelClass}>Country</label>
              <input id="app-country" value={form.country} onChange={set("country")} maxLength={80} className={inputClass} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="app-deadline" className={labelClass}>Deadline</label>
              <input id="app-deadline" type="date" value={form.deadline} onChange={set("deadline")} className={inputClass} />
            </div>
            <div>
              <label htmlFor="app-status" className={labelClass}>Status</label>
              <select id="app-status" value={form.status} onChange={set("status")} className={inputClass}>
                {applicationStatusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="app-link" className={labelClass}>Official link</label>
            <input id="app-link" type="url" value={form.link} onChange={set("link")} maxLength={500} className={inputClass} placeholder="https://" />
          </div>
        </div>

        {error && <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}

        <div className="mt-6 flex justify-end gap-2 border-t border-line pt-4">
          <button type="button" onClick={close} disabled={saving} className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-brand-soft disabled:opacity-60">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
            {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
            Add application
          </button>
        </div>
      </form>
    </dialog>
  );
}

// ─── One application card ───────────────────────────────────────────────────

function ApplicationCard({ application, onChanged, onDelete }) {
  const [open, setOpen] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [error, setError] = useState("");

  // Editable details (saved with the "Save changes" button).
  // The checklist is NOT part of this: every checklist change is saved straight away.
  const [draft, setDraft] = useState(() => ({
    notes: application.notes || "",
    deadline: toDateInput(application.deadline),
    link: application.link || "",
  }));
  const [newItem, setNewItem] = useState("");
  const [checklistBusy, setChecklistBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");

  const checklist = application.checklist || [];
  const done = checklist.filter((c) => c.done).length;
  const deadline = deadlineInfo(application.deadline);
  const isFinal = FINAL_APPLICATION_STATUSES.includes(application.status);

  async function save(body) {
    const data = await api(`/applications/${application._id}`, { method: "PATCH", body });
    onChanged(data.application);
    return data.application;
  }

  // Status changes are saved straight away.
  async function changeStatus(status) {
    setError("");
    setStatusSaving(true);
    try {
      await save({ status });
    } catch (err) {
      setError(err.message);
    }
    setStatusSaving(false);
  }

  // Every checklist change (tick, add, remove) is saved straight away, one at a time.
  async function saveChecklist(next) {
    setError("");
    setChecklistBusy(true);
    try {
      await save({ checklist: next });
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      setChecklistBusy(false);
    }
  }

  const toggleItem = (index) =>
    saveChecklist(checklist.map((item, i) => (i === index ? { ...item, done: !item.done } : item)));

  const removeItem = (index) => saveChecklist(checklist.filter((_, i) => i !== index));

  async function addItem() {
    const label = newItem.trim();
    if (!label) return;
    if (await saveChecklist([...checklist, { label, done: false }])) setNewItem("");
  }

  async function saveDetails() {
    setError("");
    setSavedMessage("");
    setSaving(true);
    try {
      await save({ notes: draft.notes, deadline: draft.deadline || null, link: draft.link.trim() });
      setSavedMessage("Saved");
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  return (
    <li className={`rounded-2xl border border-line bg-surface ${isFinal ? "opacity-80" : ""}`}>
      <div className="flex flex-wrap items-start gap-3 p-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={applicationStatusTone[application.status]}>{applicationStatusLabels[application.status]}</Badge>
            {application.deadline && !isFinal && <Badge tone={deadline.tone}>{deadline.label}</Badge>}
          </div>
          <h3 className="mt-1.5 text-sm font-semibold text-ink">
            {application.opportunity ? (
              <Link to={`/opportunities/${application.opportunity}`} className="hover:text-brand-text">{application.title}</Link>
            ) : (
              application.title
            )}
          </h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            {[application.organization, application.country].filter(Boolean).join(" · ") || "Custom application"}
            {application.deadline && ` · Deadline ${formatDate(application.deadline)}`}
            {application.submittedAt && ` · Submitted ${formatDate(application.submittedAt)}`}
          </p>

          {checklist.length > 0 && (
            <div className="mt-3 flex max-w-xs items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="presentation">
                <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(done / checklist.length) * 100}%` }} />
              </div>
              <span className="text-xs tabular-nums text-ink-muted">{done}/{checklist.length} ready</span>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <label htmlFor={`status-${application._id}`} className="sr-only">Status of {application.title}</label>
          <select
            id={`status-${application._id}`}
            value={application.status}
            onChange={(e) => changeStatus(e.target.value)}
            disabled={statusSaving}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm text-ink focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-lavender/40 disabled:opacity-60"
          >
            {applicationStatusOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={`application-${application._id}`}
            aria-label={open ? "Hide details" : "Show details"}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-line"
          >
            {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mx-5 mb-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}

      {open && (
        <div id={`application-${application._id}`} className="space-y-5 border-t border-line px-5 pb-5 pt-4">
          {/* Checklist: every change is saved immediately */}
          <div>
            <p className={labelClass}>Documents & tasks</p>
            {checklist.length === 0 && <p className="text-sm text-ink-muted">No items yet. Add the documents you need to prepare.</p>}
            <ul className="space-y-1.5" aria-busy={checklistBusy}>
              {checklist.map((item, idx) => (
                <li key={`${item.label}-${idx}`} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleItem(idx)}
                    aria-pressed={Boolean(item.done)}
                    aria-label={`${item.done ? "Mark as not ready" : "Mark as ready"}: ${item.label}`}
                    disabled={checklistBusy}
                    className="shrink-0 text-brand-text disabled:opacity-50"
                  >
                    {item.done ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                  </button>
                  <span className={`flex-1 text-sm ${item.done ? "text-ink-muted line-through" : "text-ink"}`}>{item.label}</span>
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    disabled={checklistBusy}
                    aria-label={`Remove ${item.label}`}
                    className="rounded p-1 text-ink-muted hover:bg-danger-bg hover:text-danger-text disabled:opacity-50"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex gap-2">
              <label htmlFor={`new-item-${application._id}`} className="sr-only">New checklist item</label>
              <input
                id={`new-item-${application._id}`}
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addItem(); } }}
                maxLength={150}
                placeholder="Add a document or task…"
                className={inputClass}
              />
              <button type="button" onClick={addItem} disabled={checklistBusy} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink hover:bg-brand-soft disabled:opacity-50">
                <Plus size={14} /> Add
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`deadline-${application._id}`} className={labelClass}>Deadline</label>
              <input id={`deadline-${application._id}`} type="date" value={draft.deadline} onChange={(e) => setDraft((d) => ({ ...d, deadline: e.target.value }))} className={inputClass} />
              <AddToCalendarButton
                title={application.title}
                deadline={application.deadline}
                url={/^https?:\/\//i.test(application.link || "") ? application.link : ""}
                uid={`application-${application._id}`}
                details={[application.organization, application.country].filter(Boolean).join(" · ")}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-brand-text hover:underline"
              />
            </div>
            <div>
              <label htmlFor={`link-${application._id}`} className={labelClass}>Official link</label>
              <div className="flex gap-2">
                <input id={`link-${application._id}`} type="url" value={draft.link} onChange={(e) => setDraft((d) => ({ ...d, link: e.target.value }))} maxLength={500} placeholder="https://" className={inputClass} />
                {/^https?:\/\//i.test(application.link || "") && (
                  <a href={application.link} target="_blank" rel="noopener noreferrer" aria-label="Open the official page" className="inline-flex shrink-0 items-center rounded-lg border border-line px-2.5 text-ink-muted hover:bg-brand-soft hover:text-brand-text">
                    <ExternalLink size={15} />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor={`notes-${application._id}`} className={labelClass}>Notes</label>
            <textarea
              id={`notes-${application._id}`}
              rows={3}
              maxLength={3000}
              value={draft.notes}
              onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
              placeholder="Referees, login details reminder (never your password), interview dates…"
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <button type="button" onClick={() => onDelete(application)} className="inline-flex items-center gap-1.5 text-sm font-medium text-danger-text hover:underline">
              <Trash2 size={14} aria-hidden="true" /> Remove from tracker
            </button>
            <div className="flex items-center gap-3">
              {savedMessage && <span role="status" className="text-xs text-ink-muted">{savedMessage}</span>}
              <button type="button" onClick={saveDetails} disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
                {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}
    </li>
  );
}

// ─── Page ───────────────────────────────────────────────────────────────────

export default function ApplicationsPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, applications: [], error: "" });
  const [filter, setFilter] = useState("all");
  const [adding, setAdding] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/applications")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, applications: data.applications, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, applications: [], error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  // Counts follow the list on screen, so they update at once after a change.
  const counts = useMemo(() => {
    const c = {};
    for (const a of result.applications) c[a.status] = (c[a.status] || 0) + 1;
    return c;
  }, [result.applications]);

  const shown = useMemo(
    () => sortApplications(filter === "all" ? result.applications : result.applications.filter((a) => a.status === filter)),
    [result.applications, filter]
  );

  const replaceOne = (updated) =>
    setResult((r) => ({ ...r, applications: r.applications.map((a) => (a._id === updated._id ? updated : a)) }));

  function handleCreated(application) {
    setAdding(false);
    setFilter("all");
    setResult((r) => ({ ...r, applications: [application, ...r.applications] }));
  }

  async function confirmDelete() {
    setDeleteError("");
    setDeleting(true);
    try {
      await api(`/applications/${toDelete._id}`, { method: "DELETE" });
      setResult((r) => ({ ...r, applications: r.applications.filter((a) => a._id !== toDelete._id) }));
    } catch (err) {
      setDeleteError(err.message);
    }
    setDeleting(false);
    setToDelete(null);
  }

  const chip = (value, label, count) => (
    <button
      key={value}
      type="button"
      onClick={() => setFilter(value)}
      aria-pressed={filter === value}
      className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
        filter === value ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink hover:border-brand-text hover:text-brand-text"
      }`}
    >
      {label} <span className="tabular-nums opacity-80">({count})</span>
    </button>
  );

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">My applications</p>
          <h1 className="mt-1 text-3xl font-semibold text-ink md:text-4xl">Every application, one place.</h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            Track each step from planning to the final answer, tick off documents, and keep your notes. Only you can see this page.
          </p>
        </div>
        <button onClick={() => setAdding(true)} className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover">
          <Plus size={16} aria-hidden="true" /> Add application
        </button>
      </div>

      {loading && (
        <ul className="mt-8 space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => <li key={i} className="h-28 animate-pulse rounded-2xl bg-line" />)}
        </ul>
      )}

      {!loading && result.error && (
        <div role="alert" className="mt-8 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
        </div>
      )}

      {!loading && !result.error && result.applications.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <ListChecks size={28} className="mx-auto text-brand-text" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-ink">No applications yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            Open any opportunity and choose <strong>Track my application</strong>. Its required documents become your checklist.
            Applying somewhere we don't list? Use <strong>Add application</strong>.
          </p>
          <Link to="/opportunities" className="mt-5 inline-block rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
            Browse opportunities
          </Link>
        </div>
      )}

      {!loading && !result.error && result.applications.length > 0 && (
        <>
          <div role="group" aria-label="Filter by status" className="mt-8 flex flex-wrap gap-2">
            {chip("all", "All", result.applications.length)}
            {applicationStatusOptions.filter((o) => counts[o.value]).map((o) => chip(o.value, o.label, counts[o.value]))}
          </div>

          {deleteError && <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-4 py-2 text-sm text-danger-text">{deleteError}</p>}

          {shown.length === 0 ? (
            <p className="mt-6 text-sm text-ink-muted">
              Nothing with this status. <button onClick={() => setFilter("all")} className="font-semibold text-brand-text hover:underline">Show all</button>
            </p>
          ) : (
            // The h2 is heard by screen readers only: it gives the application cards (h3) a section heading
            <>
              <h2 className="sr-only">Your applications</h2>
              <ul className="mt-5 space-y-3">
                {shown.map((application) => (
                  <ApplicationCard key={application._id} application={application} onChanged={replaceOne} onDelete={setToDelete} />
                ))}
              </ul>
            </>
          )}
        </>
      )}

      <AddApplicationDialog open={adding} onClose={() => setAdding(false)} onCreated={handleCreated} />
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Remove this application?"
        message={toDelete ? `"${toDelete.title}" and its notes and checklist will be removed from your tracker. This cannot be undone.` : ""}
        confirmLabel="Remove"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
