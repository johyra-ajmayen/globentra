import { useEffect, useState } from "react";
import { CalendarPlus, CheckCircle2, Mail, Trash2, Video, XCircle, UserX } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import { CONSULTATION_SERVICES, SERVICE_LABELS, TOPIC_LABELS, clockLabel, formatSlot, previewSlots } from "../../lib/consultations";

// Admin -> Consultations (Phase 5): free video consultations with students.
// 1. Open free times (Bangladesh time). 2. Students book them. 3. Add the video link: the student
// gets it by email. 4. Afterwards mark it done or missed. Cancelling tells the student why.
// Each booking says which service it is for (study, medical...); times can be kept for one service,
// and the list can be narrowed to one service.

const VIEWS = [
  { id: "upcoming", label: "Upcoming bookings" },
  { id: "open", label: "Free times" },
  { id: "past", label: "Past" },
];
const LENGTHS = [15, 20, 30, 45, 60];
const STATUS = { booked: ["brand", "Booked"], done: ["brand", "Done"], missed: ["warm", "Missed"], cancelled: ["muted", "Cancelled"], open: ["muted", "Free"] };
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });

// "Add free times": date + from/to + slot length, with a preview of the times it makes.
function AddSlots({ onAdded }) {
  const [form, setForm] = useState({ date: "", from: "16:00", to: "18:00", minutes: "30", service: "" });
  const [state, setState] = useState({ busy: false, error: "", done: "" });
  const preview = previewSlots(form.from, form.to, form.minutes);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const field = "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink";

  async function submit(e) {
    e.preventDefault();
    setState({ busy: true, error: "", done: "" });
    try {
      const { created, skipped } = await api("/admin/consultations", { method: "POST", body: { ...form, minutes: Number(form.minutes) } });
      setState({ busy: false, error: "", done: `Added ${created} free time${created === 1 ? "" : "s"}${skipped ? ` (${skipped} already existed)` : ""}.` });
      onAdded();
    } catch (err) {
      setState({ busy: false, error: err.message, done: "" });
    }
  }

  return (
    <form onSubmit={submit} className="mb-6 rounded-xl border border-line bg-surface p-4" aria-labelledby="add-slots">
      <h2 id="add-slots" className="flex items-center gap-2 font-sans text-base font-semibold text-ink">
        <CalendarPlus size={17} aria-hidden="true" className="text-brand-text" /> Add free times
      </h2>
      <p className="mt-0.5 text-xs text-ink-muted">In Bangladesh time. Students can book a time from 2 hours before it starts.</p>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
        <label className="text-sm font-medium text-ink">Date
          <input type="date" required min={today()} value={form.date} onChange={set("date")} className={field} />
        </label>
        <label className="text-sm font-medium text-ink">From
          <input type="time" required value={form.from} onChange={set("from")} className={field} />
        </label>
        <label className="text-sm font-medium text-ink">To
          <input type="time" required value={form.to} onChange={set("to")} className={field} />
        </label>
        <label className="text-sm font-medium text-ink">Each consultation
          <select value={form.minutes} onChange={set("minutes")} className={field}>
            {LENGTHS.map((m) => <option key={m} value={m}>{m} minutes</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-ink">For
          <select value={form.service} onChange={set("service")} className={field}>
            <option value="">Any service</option>
            {CONSULTATION_SERVICES.map((id) => <option key={id} value={id}>{SERVICE_LABELS[id]} only</option>)}
          </select>
        </label>
      </div>
      <p className="mt-3 text-xs text-ink-muted" aria-live="polite">
        {preview.length === 0
          ? "These times make no consultation: check From, To and the length."
          : `Makes ${preview.length} time${preview.length === 1 ? "" : "s"}: ${preview.map(clockLabel).join(", ")}.`}
      </p>
      {state.error && <p role="alert" className="mt-2 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}
      {state.done && <p role="status" className="mt-2 text-sm font-medium text-brand-text">{state.done}</p>}
      <button type="submit" disabled={state.busy || preview.length === 0} className="mt-3 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
        {state.busy ? "Adding…" : "Add these times"}
      </button>
    </form>
  );
}

// The video link of one booking, with its own Save button.
function LinkField({ consultation, onSaved }) {
  const [link, setLink] = useState(consultation.meetingLink || "");
  const [state, setState] = useState({ busy: false, error: "", saved: false });
  const id = `link-${consultation._id}`;

  async function save(e) {
    e.preventDefault();
    setState({ busy: true, error: "", saved: false });
    try {
      await api(`/admin/consultations/${consultation._id}`, { method: "PATCH", body: { meetingLink: link.trim() } });
      setState({ busy: false, error: "", saved: true });
      onSaved();
    } catch (err) {
      setState({ busy: false, error: err.message, saved: false });
    }
  }

  return (
    <form onSubmit={save} className="mt-2">
      <label htmlFor={id} className="text-xs font-medium text-ink">Video-call link (Google Meet, Zoom…)</label>
      <div className="mt-1 flex flex-wrap gap-2">
        <input id={id} type="url" inputMode="url" placeholder="https://meet.google.com/…" value={link} onChange={(e) => setLink(e.target.value)}
          className="min-w-0 flex-1 basis-60 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink" />
        <button type="submit" disabled={state.busy} className="rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-brand-text hover:bg-brand-soft disabled:opacity-60">
          {state.busy ? "Saving…" : consultation.meetingLink ? "Update link" : "Save and send to student"}
        </button>
      </div>
      {state.error && <p role="alert" className="mt-1 text-xs text-danger-text">{state.error}</p>}
      {state.saved && <p role="status" className="mt-1 text-xs text-brand-text">Saved. The student was emailed the link.</p>}
    </form>
  );
}

export default function AdminConsultations() {
  const [view, setView] = useState("upcoming");
  const [service, setService] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const loadKey = `${view}|${service}|${reloadKey}`;
  const [result, setResult] = useState({ key: "", data: null, error: "" });
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [toCancel, setToCancel] = useState(null);
  const [reason, setReason] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let ignore = false;
    api(`/admin/consultations?view=${view}${service ? `&service=${service}` : ""}`)
      .then((data) => { if (!ignore) setResult({ key: loadKey, data, error: "" }); })
      .catch((err) => { if (!ignore) setResult((r) => ({ key: loadKey, data: r.data, error: err.message })); });
    return () => { ignore = true; };
  }, [loadKey, view, service]);

  const loading = result.key !== loadKey;
  const data = result.data;
  const items = data?.view === view && (data.service || "") === service ? data.consultations : [];

  async function act(c, body) {
    setActionError("");
    setBusyId(c._id);
    try {
      await api(`/admin/consultations/${c._id}`, { method: "PATCH", body });
      reload();
    } catch (err) {
      setActionError(err.message);
    }
    setBusyId("");
  }

  async function confirmCancel() {
    await act(toCancel, { status: "cancelled", cancelReason: reason.trim() });
    setToCancel(null);
    setReason("");
  }

  async function confirmDelete() {
    setActionError("");
    try {
      await api(`/admin/consultations/${toDelete._id}`, { method: "DELETE" });
      reload();
    } catch (err) {
      setActionError(err.message);
    }
    setToDelete(null);
  }

  const counts = data?.counts;
  return (
    <div>
      <h1 className="text-2xl font-semibold text-ink">Consultations</h1>
      <p className="mb-4 text-sm text-ink-muted">Free video consultations. Open free times, add the video link to each booking, and mark it done afterwards.</p>

      <AddSlots onAdded={reload} />

      {counts?.needsLink > 0 && (
        <p className="mb-3 flex items-center gap-2 rounded-lg border border-line bg-brand-soft px-3 py-2 text-sm text-ink">
          <Video size={16} aria-hidden="true" className="text-brand-text" />
          {counts.needsLink} upcoming consultation{counts.needsLink === 1 ? " needs" : "s need"} a video link.
        </p>
      )}

      <div role="group" aria-label="Service" className="mb-3 flex flex-wrap gap-2">
        {["", ...CONSULTATION_SERVICES].map((id) => (
          <button key={id || "all"} type="button" aria-pressed={service === id} onClick={() => setService(id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${service === id ? "border-brand bg-brand-soft text-brand-text" : "border-line bg-surface text-ink-muted hover:border-brand-text"}`}>
            {id ? SERVICE_LABELS[id] : "All services"}
            {id && data?.byService?.[id] > 0 && <span className="ml-1 rounded-full bg-brand px-1.5 text-[11px] text-white tabular-nums">{data.byService[id]}</span>}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Show" className="mb-4 flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${view === v.id ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink hover:border-brand-text"}`}>
            {v.label}
            {counts && v.id !== "past" && <span className="ml-1 tabular-nums">({counts[v.id]})</span>}
          </button>
        ))}
      </div>

      {(result.error || actionError) && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{actionError || result.error}</span>
          <button onClick={reload} className="font-semibold underline">Try again</button>
        </div>
      )}

      {loading && !items.length && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-line" />)}</div>}

      {!loading && items.length === 0 && !result.error && (
        <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
          <p className="font-medium text-ink">
            {view === "upcoming" ? "No upcoming bookings" : view === "open" ? "No free times" : "Nothing here yet"}
          </p>
          <p className="mt-1 text-sm text-ink-muted">
            {view === "open" ? "Add free times above; students can then book them." : "Bookings appear here, and you get a notification for each one."}
          </p>
        </div>
      )}

      {items.length > 0 && (
        <ul className={`divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface ${loading ? "opacity-60" : ""}`}>
          {items.map((c) => {
            const [tone, label] = STATUS[c.status] || STATUS.open;
            const past = view === "past";
            return (
              <li key={c._id} className="px-4 py-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                      {formatSlot(c.startsAt)} <span className="font-normal text-ink-muted">· {c.durationMinutes} min</span>
                      {(past || c.status !== "open") && <Badge tone={tone}>{label}</Badge>}
                      {c.status === "booked" && !c.meetingLink && <Badge tone="warm">Needs link</Badge>}
                      {c.status === "open"
                        ? c.forService && <Badge tone="muted">{SERVICE_LABELS[c.forService]} only</Badge>
                        : <Badge tone="brand">{SERVICE_LABELS[c.service || "study"]}</Badge>}
                    </p>
                    {c.student ? (
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {c.student.fullName} · <a href={`mailto:${c.student.email}`} className="inline-flex items-center gap-1 text-brand-text hover:underline"><Mail size={12} aria-hidden="true" />{c.student.email}</a>
                        {c.topic && <> · {TOPIC_LABELS[c.topic]}</>}
                      </p>
                    ) : c.status !== "open" ? (
                      <p className="mt-0.5 text-xs text-ink-muted">Account deleted{c.topic && <> · {TOPIC_LABELS[c.topic]}</>}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1">
                    {view === "upcoming" && (
                      <>
                        <button type="button" disabled={busyId === c._id} onClick={() => act(c, { status: "done" })}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-text hover:bg-brand-soft disabled:opacity-50">
                          <CheckCircle2 size={14} aria-hidden="true" /> Done
                        </button>
                        <button type="button" disabled={busyId === c._id} onClick={() => act(c, { status: "missed" })}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:bg-line disabled:opacity-50">
                          <UserX size={14} aria-hidden="true" /> Missed
                        </button>
                        <button type="button" onClick={() => setToCancel(c)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-danger-text hover:bg-danger-bg">
                          <XCircle size={14} aria-hidden="true" /> Cancel
                        </button>
                      </>
                    )}
                    {view === "open" && (
                      <button type="button" onClick={() => setToDelete(c)} aria-label={`Remove the free time ${formatSlot(c.startsAt)}`} className="rounded-lg p-2 text-danger-text hover:bg-danger-bg">
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
                {c.question && <p className="mt-2 whitespace-pre-line rounded-lg bg-page p-3 text-sm leading-6 text-ink">{c.question}</p>}
                {c.status === "cancelled" && c.cancelReason && <p className="mt-1 text-xs text-ink-muted">Reason given: {c.cancelReason}</p>}
                {view === "upcoming" && <LinkField key={c.meetingLink} consultation={c} onSaved={reload} />}
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(toCancel)}
        title="Cancel this consultation?"
        message={
          <>
            The student is emailed that you had to cancel, with your reason, and can book another time.
            <label className="mt-3 block text-sm font-medium text-ink">Reason (optional)
              <input value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink" />
            </label>
          </>
        }
        confirmLabel="Cancel consultation"
        danger
        busy={Boolean(toCancel) && busyId === toCancel._id}
        onConfirm={confirmCancel}
        onCancel={() => { setToCancel(null); setReason(""); }}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Remove this free time?"
        message={toDelete ? `${formatSlot(toDelete.startsAt)} will no longer be offered to students.` : ""}
        confirmLabel="Remove"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
