import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import {
  CheckCircle2, ChevronDown, ChevronUp, Circle, ExternalLink, ListChecks, Loader2, Plane, Plus, Sparkles, Trash2, X,
} from "lucide-react";
import { api } from "../lib/api";
import Badge from "../components/Badge";
import ConfirmDialog from "../components/ConfirmDialog";
import AddToCalendarButton from "../components/AddToCalendarButton";
import { COMMON_TIME_ZONES, deadlineInfo, zonedParts } from "../lib/opportunityOptions";
import {
  ACTIVE_APPLICATION_STATUSES, FINAL_APPLICATION_STATUSES,
  applicationStatusOptions, applicationStatusTone,
} from "../lib/applicationOptions";
import { useLanguage } from "../context/LanguageContext";
import DeadlineTime from "../components/DeadlineTime";
import ProgressSteps from "../components/applications/ProgressSteps";
import ApplicationSummary from "../components/applications/ApplicationSummary";
import NextStepPrompt from "../components/applications/NextStepPrompt";

// The coloured left edge of each card, by status (the status is always written too).
const STATUS_EDGE = {
  planning: "border-l-lavender/60",
  preparing: "border-l-warm",
  submitted: "border-l-brand",
  interview: "border-l-brand",
  offer: "border-l-brand",
  rejected: "border-l-danger-text/60",
  withdrawn: "border-l-line",
};

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";
const labelClass = "mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted";

// A stored deadline -> the date and time fields, as written in its own time zone (task 11).
// An older date-only deadline (no zone yet) shows its date and no time.
const toDeadlineFields = (iso, timeZone) => {
  if (!iso) return { deadline: "", deadlineTime: "", deadlineTimeZone: timeZone || "" };
  const parts = zonedParts(iso, timeZone || "UTC");
  return { deadline: parts.date, deadlineTime: timeZone ? parts.time : "", deadlineTimeZone: timeZone || "" };
};

// What the server needs for a deadline: the date (or null), and the optional time and zone.
const deadlineBody = (v) => ({
  deadline: v.deadline || null,
  deadlineTime: v.deadline ? v.deadlineTime : "",
  deadlineTimeZone: v.deadline ? v.deadlineTimeZone : "",
});

// Date, optional time and time zone fields for a deadline (task 11). Without a time it closes at
// 23:59; without a zone the server uses the country's usual one, or Bangladesh time.
function DeadlineFields({ idPrefix, value, onChange }) {
  const { t } = useLanguage();
  const zones = [...new Set([value.deadlineTimeZone, ...COMMON_TIME_ZONES].filter(Boolean))];
  return (
    <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
      <div>
        <label htmlFor={`${idPrefix}-deadline`} className={labelClass}>{t("apps.deadline")}</label>
        <input id={`${idPrefix}-deadline`} type="date" value={value.deadline} onChange={(e) => onChange({ deadline: e.target.value })} className={inputClass} />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-time`} className={labelClass}>{t("apps.deadlineTime")}</label>
        <input id={`${idPrefix}-time`} type="time" value={value.deadlineTime} disabled={!value.deadline} onChange={(e) => onChange({ deadlineTime: e.target.value })} className={inputClass} />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-zone`} className={labelClass}>{t("apps.timeZone")}</label>
        <select id={`${idPrefix}-zone`} value={value.deadlineTimeZone} disabled={!value.deadline} onChange={(e) => onChange({ deadlineTimeZone: e.target.value })} className={inputClass}>
          <option value="">{t("apps.timeZoneAuto")}</option>
          {zones.map((zone) => <option key={zone} value={zone}>{zone === "Asia/Dhaka" ? t("deadline.bd") : zone.replace(/_/g, " ")}</option>)}
        </select>
      </div>
    </div>
  );
}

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
  const { t } = useLanguage();
  const empty = { title: "", organization: "", country: "", link: "", deadline: "", deadlineTime: "", deadlineTimeZone: "", status: "planning" };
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
    if (form.title.trim().length < 2) return setError(t("apps.titleRequired"));
    setSaving(true);
    try {
      const data = await api("/applications", {
        method: "POST",
        body: { ...form, title: form.title.trim(), ...deadlineBody(form) },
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
            <h2 id="add-application-title" className="text-base font-semibold text-ink">{t("apps.dialogTitle")}</h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              {t("apps.dialogText")}
            </p>
          </div>
          <button type="button" onClick={close} aria-label={t("apps.close")} className="rounded-lg p-1.5 text-ink-muted hover:bg-line">
            <X size={18} />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="app-title" className={labelClass}>{t("apps.titleLabel")}</label>
            <input id="app-title" value={form.title} onChange={set("title")} maxLength={150} required className={inputClass} placeholder={t("apps.titlePlaceholder")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="app-org" className={labelClass}>{t("apps.org")}</label>
              <input id="app-org" value={form.organization} onChange={set("organization")} maxLength={150} className={inputClass} placeholder={t("apps.orgPlaceholder")} />
            </div>
            <div>
              <label htmlFor="app-country" className={labelClass}>{t("apps.country")}</label>
              <input id="app-country" value={form.country} onChange={set("country")} maxLength={80} className={inputClass} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <DeadlineFields idPrefix="app" value={form} onChange={(patch) => setForm((f) => ({ ...f, ...patch }))} />
            <div>
              <label htmlFor="app-status" className={labelClass}>{t("apps.status")}</label>
              <select id="app-status" value={form.status} onChange={set("status")} className={inputClass}>
                {applicationStatusOptions.map((o) => <option key={o.value} value={o.value}>{t(`appStatus.${o.value}`)}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="app-link" className={labelClass}>{t("apps.link")}</label>
            <input id="app-link" type="url" value={form.link} onChange={set("link")} maxLength={500} className={inputClass} placeholder="https://" />
          </div>
        </div>

        {error && <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}

        <div className="mt-6 flex justify-end gap-2 border-t border-line pt-4">
          <button type="button" onClick={close} disabled={saving} className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-brand-soft disabled:opacity-60">
            {t("common.cancel")}
          </button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
            {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
            {t("apps.add")}
          </button>
        </div>
      </form>
    </dialog>
  );
}

// ─── One application card ───────────────────────────────────────────────────

function ApplicationCard({ application, onChanged, onDelete }) {
  const lang = useLanguage();
  const { t, n, country, date } = lang;
  const [open, setOpen] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);
  const [error, setError] = useState("");

  // Editable details (saved with the "Save changes" button).
  // The checklist is NOT part of this: every checklist change is saved straight away.
  const [draft, setDraft] = useState(() => ({
    notes: application.notes || "",
    ...toDeadlineFields(application.deadline, application.deadlineTimeZone),
    link: application.link || "",
  }));
  const [newItem, setNewItem] = useState("");
  const [checklistBusy, setChecklistBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");
  const [autoNote, setAutoNote] = useState(""); // "Moved to Preparing" after the first tick

  const checklist = application.checklist || [];
  const done = checklist.filter((c) => c.done).length;
  const deadline = deadlineInfo(application.deadline, lang, application.deadlineTimeZone);
  const isFinal = FINAL_APPLICATION_STATUSES.includes(application.status);

  async function save(body) {
    const data = await api(`/applications/${application._id}`, { method: "PATCH", body });
    // The server moves "Planning" to "Preparing" by itself when the first item is ticked: say so.
    setAutoNote(data.autoStatus ? t("apps.autoMoved", { status: t(`appStatus.${data.autoStatus}`) }) : "");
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
      await save({ notes: draft.notes, ...deadlineBody(draft), link: draft.link.trim() });
      setSavedMessage(t("apps.saved"));
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  return (
    <li className={`animate-fade-in overflow-hidden rounded-2xl border border-l-4 border-line bg-surface transition-shadow duration-200 hover:shadow-md ${STATUS_EDGE[application.status] || "border-l-line"} ${isFinal && application.status !== "offer" ? "opacity-85" : ""}`}>
      <div className="flex flex-col-reverse gap-3 p-4 sm:flex-row sm:items-start sm:p-5">
        <div className="min-w-0 sm:flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={applicationStatusTone[application.status]}>{t(`appStatus.${application.status}`)}</Badge>
            {application.deadline && !isFinal && <Badge tone={deadline.tone} title={deadline.title}>{deadline.label}</Badge>}
          </div>
          <h3 className="mt-1.5 text-sm font-semibold text-ink">
            {application.opportunity ? (
              <Link to={`/opportunities/${application.opportunity}`} className="hover:text-brand-text">{application.title}</Link>
            ) : (
              application.title
            )}
          </h3>
          <p className="mt-0.5 text-xs text-ink-muted">
            {[application.organization, country(application.country)].filter(Boolean).join(" · ") || t("apps.custom")}
            {application.deadline && <DeadlineTime value={application.deadline} timeZone={application.deadlineTimeZone} labelKey="apps.deadlineOn" />}
            {application.submittedAt && t("apps.submittedOn", { date: date(application.submittedAt) })}
          </p>

          {/* After an offer (task 14): visa, housing and departure checklists */}
          {application.status === "offer" && (
            <Link to={`/applications/${application._id}/after-offer`} className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text hover:underline">
              <Plane size={15} aria-hidden="true" /> {t("apps.afterOfferLink")}
            </Link>
          )}

          <div className="max-w-md">
            <ProgressSteps status={application.status} />
          </div>

          {checklist.length > 0 && (
            <div className="mt-3 flex max-w-xs items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line" role="presentation">
                <div className="h-full rounded-full bg-linear-to-r from-lavender to-brand transition-all duration-500" style={{ width: `${(done / checklist.length) * 100}%` }} />
              </div>
              <span className="text-xs tabular-nums text-ink-muted">{t("apps.ready", { done: n(done), total: n(checklist.length) })}</span>
            </div>
          )}

          {autoNote && (
            <p role="status" className="animate-pop-in mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-medium text-brand-text">
              <Sparkles size={13} aria-hidden="true" /> {autoNote}
            </p>
          )}

          <NextStepPrompt application={application} busy={statusSaving} onAnswer={changeStatus} />
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2">
          <label htmlFor={`status-${application._id}`} className="sr-only">{t("apps.statusOf", { title: application.title })}</label>
          <select
            id={`status-${application._id}`}
            value={application.status}
            onChange={(e) => changeStatus(e.target.value)}
            disabled={statusSaving}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm text-ink focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-lavender/40 disabled:opacity-60"
          >
            {applicationStatusOptions.map((o) => <option key={o.value} value={o.value}>{t(`appStatus.${o.value}`)}</option>)}
          </select>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={`application-${application._id}`}
            aria-label={open ? t("apps.hideDetails") : t("apps.showDetails")}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-line"
          >
            {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>
      </div>

      {error && <p role="alert" className="mx-5 mb-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}

      {open && (
        <div id={`application-${application._id}`} className="animate-pop-in space-y-5 border-t border-line bg-page/40 px-5 pb-5 pt-4">
          {/* Checklist: every change is saved immediately */}
          <div>
            <p className={labelClass}>{t("apps.tasks")}</p>
            {checklist.length === 0 && <p className="text-sm text-ink-muted">{t("apps.noItems")}</p>}
            <ul className="space-y-1.5" aria-busy={checklistBusy}>
              {checklist.map((item, idx) => (
                <li key={`${item.label}-${idx}`} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleItem(idx)}
                    aria-pressed={Boolean(item.done)}
                    aria-label={item.done ? t("apps.markNotReady", { item: item.label }) : t("apps.markReady", { item: item.label })}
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
                    aria-label={t("apps.removeItem", { item: item.label })}
                    className="rounded p-1 text-ink-muted hover:bg-danger-bg hover:text-danger-text disabled:opacity-50"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex gap-2">
              <label htmlFor={`new-item-${application._id}`} className="sr-only">{t("apps.newItem")}</label>
              <input
                id={`new-item-${application._id}`}
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addItem(); } }}
                maxLength={150}
                placeholder={t("apps.newItemPlaceholder")}
                className={inputClass}
              />
              <button type="button" onClick={addItem} disabled={checklistBusy} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink hover:bg-brand-soft disabled:opacity-50">
                <Plus size={14} /> {t("apps.addItem")}
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <DeadlineFields idPrefix={`deadline-${application._id}`} value={draft} onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))} />
              <AddToCalendarButton
                title={application.title}
                deadline={application.deadline}
                timeZone={application.deadlineTimeZone}
                url={/^https?:\/\//i.test(application.link || "") ? application.link : ""}
                uid={`application-${application._id}`}
                details={[application.organization, application.country].filter(Boolean).join(" · ")}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-brand-text hover:underline"
              />
            </div>
            <div>
              <label htmlFor={`link-${application._id}`} className={labelClass}>{t("apps.link")}</label>
              <div className="flex gap-2">
                <input id={`link-${application._id}`} type="url" value={draft.link} onChange={(e) => setDraft((d) => ({ ...d, link: e.target.value }))} maxLength={500} placeholder="https://" className={inputClass} />
                {/^https?:\/\//i.test(application.link || "") && (
                  <a href={application.link} target="_blank" rel="noopener noreferrer" aria-label={t("apps.openOfficial")} className="inline-flex shrink-0 items-center rounded-lg border border-line px-2.5 text-ink-muted hover:bg-brand-soft hover:text-brand-text">
                    <ExternalLink size={15} />
                  </a>
                )}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor={`notes-${application._id}`} className={labelClass}>{t("apps.notes")}</label>
            <textarea
              id={`notes-${application._id}`}
              rows={3}
              maxLength={3000}
              value={draft.notes}
              onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
              placeholder={t("apps.notesPlaceholder")}
              className={`${inputClass} resize-y`}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <button type="button" onClick={() => onDelete(application)} className="inline-flex items-center gap-1.5 text-sm font-medium text-danger-text hover:underline">
              <Trash2 size={14} aria-hidden="true" /> {t("apps.removeFromTracker")}
            </button>
            <div className="flex items-center gap-3">
              {savedMessage && <span role="status" className="text-xs text-ink-muted">{savedMessage}</span>}
              <button type="button" onClick={saveDetails} disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
                {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                {t("profile.save")}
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
  const { t, n } = useLanguage();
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
      {label} <span className="tabular-nums">({n(count)})</span>
    </button>
  );

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("apps.eyebrow")}</p>
          <h1 className="mt-1 text-3xl font-semibold text-ink md:text-4xl">{t("apps.heading")}</h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-muted">
            {t("apps.intro")}
          </p>
        </div>
        <button onClick={() => setAdding(true)} className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover">
          <Plus size={16} aria-hidden="true" /> {t("apps.add")}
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
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}

      {!loading && !result.error && result.applications.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <ListChecks size={28} className="mx-auto text-brand-text" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-ink">{t("apps.emptyTitle")}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            {t("apps.emptyBefore")} <strong>{t("track.start")}</strong>{t("apps.emptyMiddle")} <strong>{t("apps.add")}</strong>.
          </p>
          <Link to="/opportunities" className="mt-5 inline-block rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
            {t("common.browse")}
          </Link>
        </div>
      )}

      {!loading && !result.error && result.applications.length > 0 && (
        <>
          <ApplicationSummary applications={result.applications} />

          <div role="group" aria-label={t("apps.filterStatus")} className="mt-6 flex flex-wrap gap-2">
            {chip("all", t("apps.all"), result.applications.length)}
            {applicationStatusOptions.filter((o) => counts[o.value]).map((o) => chip(o.value, t(`appStatus.${o.value}`), counts[o.value]))}
          </div>

          {deleteError && <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-4 py-2 text-sm text-danger-text">{deleteError}</p>}

          {shown.length === 0 ? (
            <p className="mt-6 text-sm text-ink-muted">
              {t("apps.nothingWithStatus")} <button onClick={() => setFilter("all")} className="font-semibold text-brand-text hover:underline">{t("apps.showAll")}</button>
            </p>
          ) : (
            // The h2 is heard by screen readers only: it gives the application cards (h3) a section heading
            <>
              <h2 className="sr-only">{t("apps.listHeading")}</h2>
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
        title={t("apps.removeTitle")}
        message={toDelete ? t("apps.removeText", { title: toDelete.title }) : ""}
        confirmLabel={t("apps.remove")}
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
