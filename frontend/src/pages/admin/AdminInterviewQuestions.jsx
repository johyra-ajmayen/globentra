import { useEffect, useState } from "react";
import { EyeOff, Eye, Pencil, Plus, RotateCcw, Trash2, X } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";

// Admin -> Interview questions (Phase 5): the questions students practise in the visa interview
// practice. The built-in ones can be edited, hidden or reset to the original; you can add your own.
// Each question lists what a good answer covers. In demo mode (no live AI) an answer "covers" a
// point when it contains one of the point's keywords, or numbers/names for a "details" point.

const TOPIC_LABELS = {
  purpose: "Why this country", course: "The course", university: "The university", background: "Studies and work so far",
  funding: "Money", ties: "Ties to Bangladesh", plans: "Plans after studying", other: "Other",
};
const MAX_POINTS = 6;
const field = "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink";
const emptyPoint = () => ({ en: "", bn: "", keywords: "", details: false });
const toForm = (q) => ({
  country: q?.country || "", topic: q?.topic || "other", textEn: q?.textEn || "", textBn: q?.textBn || "", hidden: Boolean(q?.hidden),
  points: (q?.points || []).map((p) => ({ en: p.en, bn: p.bn || "", keywords: (p.keywords || []).join(", "), details: Boolean(p.details) })),
});
const toBody = (form) => ({
  ...form,
  country: form.country.trim(),
  points: form.points.filter((p) => p.en.trim()).map((p) => ({
    en: p.en.trim(), bn: p.bn.trim(), details: p.details,
    keywords: p.details ? [] : p.keywords.split(",").map((k) => k.trim()).filter(Boolean),
  })),
});

// Add or edit one question
function QuestionForm({ question, countries, onSaved, onCancel }) {
  const [form, setForm] = useState(() => toForm(question));
  const [state, setState] = useState({ busy: false, error: "" });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setPoint = (i, key, value) => setForm((f) => ({ ...f, points: f.points.map((p, j) => (j === i ? { ...p, [key]: value } : p)) }));
  const isNew = !question;

  async function submit(e) {
    e.preventDefault();
    setState({ busy: true, error: "" });
    try {
      const body = toBody(form);
      const { question: saved } = isNew
        ? await api("/admin/interview-questions", { method: "POST", body })
        : await api(`/admin/interview-questions/${encodeURIComponent(question.key)}`, { method: "PUT", body });
      onSaved(saved, isNew);
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  }

  return (
    <form onSubmit={submit} className="mb-6 rounded-xl border border-line bg-surface p-4" aria-labelledby="question-form">
      <div className="flex items-start justify-between gap-2">
        <h2 id="question-form" className="font-sans text-base font-semibold text-ink">{isNew ? "Add a question" : "Edit question"}</h2>
        <button type="button" onClick={onCancel} aria-label="Close the form" className="flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-line">
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      {question?.builtIn && <p className="mt-0.5 text-xs text-ink-muted">A built-in question. "Reset" in the list brings back the original wording.</p>}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-ink">Country
          <input list="interview-countries" value={form.country} onChange={set("country")} placeholder="Leave empty for every country" className={field} />
          <datalist id="interview-countries">{countries.map((c) => <option key={c} value={c} />)}</datalist>
        </label>
        <label className="text-sm font-medium text-ink">Topic
          <select value={form.topic} onChange={set("topic")} className={field}>
            {Object.entries(TOPIC_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-ink sm:col-span-2">Question (English)
          <input required minLength={5} maxLength={300} value={form.textEn} onChange={set("textEn")} className={field} />
        </label>
        <label className="text-sm font-medium text-ink sm:col-span-2">Question (Bangla)
          <input maxLength={300} value={form.textBn} onChange={set("textBn")} lang="bn" className={field} />
        </label>
      </div>
      <p className="mt-1 text-xs text-ink-muted">Write {"{country}"} where the country's name should go, e.g. "Why do you want to study in {"{country}"}?"</p>

      <fieldset className="mt-4">
        <legend className="text-sm font-semibold text-ink">A good answer covers</legend>
        <p className="text-xs text-ink-muted">Shown to students after they answer. Keywords (comma-separated) let the demo check tell whether an answer covers the point.</p>
        <ul className="mt-2 space-y-3">
          {form.points.map((p, i) => (
            <li key={i} className="rounded-lg border border-line p-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <label className="text-xs font-medium text-ink">Point {i + 1} (English)
                  <input required maxLength={150} value={p.en} onChange={(e) => setPoint(i, "en", e.target.value)} className={field} />
                </label>
                <label className="text-xs font-medium text-ink">Point {i + 1} (Bangla)
                  <input maxLength={150} lang="bn" value={p.bn} onChange={(e) => setPoint(i, "bn", e.target.value)} className={field} />
                </label>
                <label className="text-xs font-medium text-ink sm:col-span-2">Keywords
                  <input value={p.keywords} disabled={p.details} onChange={(e) => setPoint(i, "keywords", e.target.value)} placeholder="sponsor, father, scholarship" className={`${field} disabled:opacity-50`} />
                </label>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <label className="flex min-h-10 items-center gap-2 text-xs text-ink">
                  <input type="checkbox" checked={p.details} onChange={(e) => setPoint(i, "details", e.target.checked)} className="h-4 w-4 accent-brand" />
                  Check for numbers and names instead of keywords
                </label>
                <button type="button" onClick={() => setForm((f) => ({ ...f, points: f.points.filter((_, j) => j !== i) }))}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-danger-text hover:bg-danger-bg">
                  <Trash2 size={14} aria-hidden="true" /> Remove point {i + 1}
                </button>
              </div>
            </li>
          ))}
        </ul>
        {form.points.length < MAX_POINTS && (
          <button type="button" onClick={() => setForm((f) => ({ ...f, points: [...f.points, emptyPoint()] }))}
            className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium text-ink hover:border-brand-text">
            <Plus size={15} aria-hidden="true" /> Add a point
          </button>
        )}
      </fieldset>

      {state.error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={state.busy} className="min-h-10 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {state.busy ? "Saving…" : isNew ? "Add question" : "Save changes"}
        </button>
        <button type="button" onClick={onCancel} className="min-h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-brand-text">Cancel</button>
      </div>
    </form>
  );
}

export default function AdminInterviewQuestions() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null); // null, "new", or a question
  const [busyKey, setBusyKey] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [notice, setNotice] = useState("");

  // Loads the list; bump loadKey to load it again.
  const [loadKey, setLoadKey] = useState(0);
  const load = () => { setError(""); setLoadKey((k) => k + 1); };
  useEffect(() => {
    let ignore = false;
    api("/admin/interview-questions")
      .then((result) => { if (!ignore) setData(result); })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [loadKey]);

  const questions = data?.questions || [];
  const countries = data?.countries || [];
  const shown = filter === "all" ? questions : questions.filter((q) => (filter === "general" ? !q.country : q.country === filter));

  async function toggleHidden(q) {
    setBusyKey(q.key); setNotice("");
    try {
      await api(`/admin/interview-questions/${encodeURIComponent(q.key)}`, { method: "PUT", body: { ...toBody(toForm(q)), hidden: !q.hidden } });
      setNotice(q.hidden ? "Question shown to students again." : "Question hidden from students.");
      load();
    } catch (err) {
      setError(err.message);
    }
    setBusyKey("");
  }

  async function remove(q) {
    setToDelete(null); setBusyKey(q.key); setNotice("");
    try {
      const { message } = await api(`/admin/interview-questions/${encodeURIComponent(q.key)}`, { method: "DELETE" });
      setNotice(message === "Question reset" ? "Question reset to the built-in wording." : "Question deleted.");
      load();
    } catch (err) {
      setError(err.message);
    }
    setBusyKey("");
  }

  function saved(q, isNew) {
    setEditing(null);
    setNotice(isNew ? "Question added." : "Question saved.");
    load();
  }

  const filters = [["all", "All"], ["general", "Every country"], ...countries.map((c) => [c, c])];
  const row = "inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold disabled:opacity-50";

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Interview questions</h1>
          <p className="mb-4 text-sm text-ink-muted">The questions students practise for their visa interview. Edit or hide the built-in ones, or add your own.</p>
        </div>
        {editing === null && (
          <button type="button" onClick={() => { setEditing("new"); setNotice(""); }} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
            <Plus size={16} aria-hidden="true" /> Add a question
          </button>
        )}
      </div>

      {editing !== null && (
        <QuestionForm key={editing === "new" ? "new" : editing.key} question={editing === "new" ? null : editing} countries={countries} onSaved={saved} onCancel={() => setEditing(null)} />
      )}

      {notice && <p role="status" className="mb-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-ink">{notice}</p>}
      {error && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{error}</span>
          <button onClick={load} className="font-semibold underline">Try again</button>
        </div>
      )}

      <div role="group" aria-label="Show questions for" className="mb-4 flex flex-wrap gap-2">
        {filters.map(([id, label]) => (
          <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}
            className={`min-h-10 rounded-full border px-3 text-sm font-medium transition ${filter === id ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink hover:border-brand-text"}`}>
            {label}
          </button>
        ))}
      </div>

      {!data && !error && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-line" />)}</div>}
      {data && shown.length === 0 && (
        <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center text-sm text-ink-muted">No questions here yet.</div>
      )}

      {shown.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {shown.map((q) => (
            <li key={q.key} className={`px-4 py-3 ${q.hidden ? "bg-page" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-semibold ${q.hidden ? "text-ink-muted" : "text-ink"}`}>{q.textEn}</p>
                  {q.textBn && <p lang="bn" className="mt-0.5 text-xs text-ink-muted">{q.textBn}</p>}
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                    {q.country || "Every country"} · {TOPIC_LABELS[q.topic] || q.topic} · {q.points.length} point{q.points.length === 1 ? "" : "s"}
                    {!q.builtIn && <Badge tone="brand">Added</Badge>}
                    {q.edited && <Badge tone="warm">Edited</Badge>}
                    {q.hidden && <Badge tone="muted">Hidden</Badge>}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1">
                  <button type="button" onClick={() => { setEditing(q); setNotice(""); }} aria-label={`Edit: ${q.textEn}`} className={`${row} text-brand-text hover:bg-brand-soft`}>
                    <Pencil size={14} aria-hidden="true" /> Edit
                  </button>
                  <button type="button" disabled={busyKey === q.key} onClick={() => toggleHidden(q)} aria-label={`${q.hidden ? "Show" : "Hide"}: ${q.textEn}`} className={`${row} text-ink-muted hover:bg-line`}>
                    {q.hidden ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />} {q.hidden ? "Show" : "Hide"}
                  </button>
                  {q.edited && (
                    <button type="button" disabled={busyKey === q.key} onClick={() => setToDelete(q)} aria-label={`Reset: ${q.textEn}`} className={`${row} text-ink-muted hover:bg-line`}>
                      <RotateCcw size={14} aria-hidden="true" /> Reset
                    </button>
                  )}
                  {!q.builtIn && (
                    <button type="button" disabled={busyKey === q.key} onClick={() => setToDelete(q)} aria-label={`Delete: ${q.textEn}`} className={`${row} text-danger-text hover:bg-danger-bg`}>
                      <Trash2 size={14} aria-hidden="true" /> Delete
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={toDelete?.builtIn ? "Reset this question?" : "Delete this question?"}
        message={toDelete?.builtIn ? "Your changes are removed and the built-in wording comes back." : "Students will no longer get this question."}
        confirmLabel={toDelete?.builtIn ? "Reset" : "Delete"}
        danger={!toDelete?.builtIn}
        onConfirm={() => remove(toDelete)}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
