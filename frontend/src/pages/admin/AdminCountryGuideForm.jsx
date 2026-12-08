import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, ExternalLink, Loader2, Save, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import ConfirmDialog from "../../components/ConfirmDialog";

// Admin -> Country guides -> new / edit (Phase 1, task 8). English and Bangla side by side.
// Lists (visa steps, timeline, paperwork, and the after-offer lists) and sources are written one per line.

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";
const labelClass = "mb-1 block text-sm font-medium text-ink";

const TEXT_PARTS = [
  { key: "summary", label: "Summary", hint: "1-3 sentences: why study here.", rows: 3 },
  { key: "costs", label: "Costs", hint: "Tuition, living costs and money to show for the visa, with the year.", rows: 4 },
  { key: "englishTests", label: "English tests", hint: "Which tests and typical scores; whether MOI letters are accepted.", rows: 3 },
];
const LIST_PARTS = [
  { key: "visaSteps", label: "Visa steps", hint: "One step per line, in order." },
  { key: "timeline", label: "Timeline", hint: "One line each, e.g. \"12 months before: ...\"." },
  { key: "paperwork", label: "Paperwork in Bangladesh", hint: "One document per line." },
  // After an offer (task 14): shown to students whose application reached "offer". Students tick
  // visa and pre-departure items; keep the Bangla lines in the same order as the English ones.
  { key: "visaChecklist", label: "After offer: visa checklist", hint: "One item per line. Students tick them off. Empty = a general list is shown." },
  { key: "housingTips", label: "After offer: housing tips", hint: "One tip per line. Empty = general tips are shown." },
  { key: "preDeparture", label: "After offer: before you fly", hint: "One item per line. Students tick them off. Empty = a general list is shown." },
];
const LIST_KEYS = LIST_PARTS.map((p) => p.key);
const LANGS = [{ code: "en", name: "English" }, { code: "bn", name: "Bangla" }];

const emptyText = () => ({ summary: "", costs: "", englishTests: "", ...Object.fromEntries(LIST_KEYS.map((k) => [k, ""])) });
const EMPTY = {
  country: "", costCurrency: "", tuitionFrom: "", tuitionTo: "", livingPerYear: "", checkedAt: "", isPublished: false,
  sources: "", en: emptyText(), bn: emptyText(),
};

const lines = (text) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const numberOrNull = (v) => (v === "" || v == null ? null : Number(v));

// Server guide -> form (lists become text, one item per line).
function toForm(g) {
  const text = (t = {}) => ({
    summary: t.summary || "", costs: t.costs || "", englishTests: t.englishTests || "",
    ...Object.fromEntries(LIST_KEYS.map((k) => [k, (t[k] || []).join("\n")])),
  });
  return {
    country: g.country || "", costCurrency: g.costCurrency || "",
    tuitionFrom: g.tuitionFrom ?? "", tuitionTo: g.tuitionTo ?? "", livingPerYear: g.livingPerYear ?? "",
    checkedAt: g.checkedAt ? String(g.checkedAt).slice(0, 10) : "", isPublished: Boolean(g.isPublished),
    sources: (g.sources || []).map((s) => `${s.label} | ${s.url}`).join("\n"),
    en: text(g.en), bn: text(g.bn),
  };
}

// Form -> what the server accepts.
function toBody(f) {
  const text = (t) => ({
    summary: t.summary, costs: t.costs, englishTests: t.englishTests,
    ...Object.fromEntries(LIST_KEYS.map((k) => [k, lines(t[k])])),
  });
  return {
    country: f.country, costCurrency: f.costCurrency,
    tuitionFrom: numberOrNull(f.tuitionFrom), tuitionTo: numberOrNull(f.tuitionTo), livingPerYear: numberOrNull(f.livingPerYear),
    checkedAt: f.checkedAt || null, isPublished: f.isPublished,
    // "Name | https://..." per line; a line with only a link uses the link as its name.
    sources: lines(f.sources).map((line) => {
      const [label, url] = line.includes("|") ? line.split("|").map((s) => s.trim()) : [line, line];
      return { label, url };
    }),
    en: text(f.en), bn: text(f.bn),
  };
}

export default function AdminCountryGuideForm() {
  const { id } = useParams();
  const isNew = !id || id === "new";
  const navigate = useNavigate();
  const [form, setForm] = useState(isNew ? EMPTY : null);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (isNew) return undefined;
    let ignore = false;
    api(`/admin/country-guides/${id}`)
      .then((d) => { if (!ignore) setForm(toForm(d.guide)); })
      .catch((err) => { if (!ignore) setLoadError(err.message); });
    return () => { ignore = true; };
  }, [id, isNew]);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const setText = (lang, key, value) => setForm((f) => ({ ...f, [lang]: { ...f[lang], [key]: value } }));

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const d = await api(isNew ? "/admin/country-guides" : `/admin/country-guides/${id}`, { method: isNew ? "POST" : "PUT", body: toBody(form) });
      if (isNew) return navigate(`/admin/country-guides/${d.guide._id}`, { replace: true });
      setForm(toForm(d.guide));
      setNotice(d.guide.isPublished ? "Saved. The guide is live on the country page." : "Saved as a draft.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setDeleting(true);
    try {
      await api(`/admin/country-guides/${id}`, { method: "DELETE" });
      navigate("/admin/country-guides", { replace: true });
    } catch (err) {
      setError(err.message);
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  if (loadError) return <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{loadError}</p>;
  if (!form) return <div className="h-96 animate-pulse rounded-xl bg-line" aria-busy="true" />;

  return (
    <div className="max-w-6xl">
      <Link to="/admin/country-guides" className="inline-flex items-center gap-1 text-sm text-brand-text hover:underline">
        <ArrowLeft size={14} aria-hidden="true" /> All country guides
      </Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-ink">{isNew ? "New country guide" : `${form.country} guide`}</h1>
        {!isNew && form.isPublished && (
          <Link to={`/destinations/${encodeURIComponent(form.country)}`} target="_blank" className="inline-flex items-center gap-1 text-sm text-brand-text hover:underline">
            View on the site <ExternalLink size={13} aria-hidden="true" />
          </Link>
        )}
      </div>

      <form onSubmit={save} className="mt-6 space-y-6" noValidate>
        <section className="grid gap-4 rounded-xl border border-line bg-surface p-5 md:grid-cols-3">
          <div>
            <label htmlFor="cg-country" className={labelClass}>Country</label>
            <input id="cg-country" value={form.country} onChange={(e) => set("country", e.target.value)} maxLength={60} className={inputClass}
              placeholder="As in the listings, e.g. United Kingdom" aria-describedby="cg-country-hint" />
            <p id="cg-country-hint" className="mt-1 text-xs text-ink-muted">Spell it as the listings do, so the page matches.</p>
          </div>
          <div>
            <label htmlFor="cg-checked" className={labelClass}>Checked against sources on</label>
            <input id="cg-checked" type="date" value={form.checkedAt} onChange={(e) => set("checkedAt", e.target.value)} className={inputClass} />
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-sm font-medium text-ink">
              <input type="checkbox" checked={form.isPublished} onChange={(e) => set("isPublished", e.target.checked)} className="h-4 w-4 accent-brand" />
              Published (shown on the country page)
            </label>
          </div>
          <div>
            <label htmlFor="cg-currency" className={labelClass}>Currency of the figures</label>
            <input id="cg-currency" value={form.costCurrency} onChange={(e) => set("costCurrency", e.target.value.toUpperCase())} maxLength={3} placeholder="EUR" className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="cg-tuition-from" className={labelClass}>Tuition from</label>
              <input id="cg-tuition-from" type="number" min="0" value={form.tuitionFrom} onChange={(e) => set("tuitionFrom", e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor="cg-tuition-to" className={labelClass}>to (per year)</label>
              <input id="cg-tuition-to" type="number" min="0" value={form.tuitionTo} onChange={(e) => set("tuitionTo", e.target.value)} className={inputClass} />
            </div>
          </div>
          <div>
            <label htmlFor="cg-living" className={labelClass}>Living costs per year</label>
            <input id="cg-living" type="number" min="0" value={form.livingPerYear} onChange={(e) => set("livingPerYear", e.target.value)} className={inputClass} />
          </div>
          <div className="md:col-span-3">
            <label htmlFor="cg-sources" className={labelClass}>Official sources</label>
            <textarea id="cg-sources" rows={3} value={form.sources} onChange={(e) => set("sources", e.target.value)} className={inputClass}
              placeholder="GOV.UK: Student visa | https://www.gov.uk/student-visa" aria-describedby="cg-sources-hint" />
            <p id="cg-sources-hint" className="mt-1 text-xs text-ink-muted">One per line: name | link. At least one is needed to publish.</p>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          {LANGS.map(({ code, name }) => (
            <fieldset key={code} className="space-y-4 rounded-xl border border-line bg-surface p-5">
              <legend className="px-1 text-sm font-semibold text-ink">{name}</legend>
              {TEXT_PARTS.map((p) => (
                <div key={p.key}>
                  <label htmlFor={`cg-${code}-${p.key}`} className={labelClass}>{name} {p.label.toLowerCase()}</label>
                  <textarea id={`cg-${code}-${p.key}`} rows={p.rows} value={form[code][p.key]} lang={code} onChange={(e) => setText(code, p.key, e.target.value)}
                    className={inputClass} aria-describedby={`cg-${code}-${p.key}-hint`} />
                  <p id={`cg-${code}-${p.key}-hint`} className="mt-1 text-xs text-ink-muted">{p.hint}</p>
                </div>
              ))}
              {LIST_PARTS.map((p) => (
                <div key={p.key}>
                  <label htmlFor={`cg-${code}-${p.key}`} className={labelClass}>{name} {p.label.toLowerCase()}</label>
                  <textarea id={`cg-${code}-${p.key}`} rows={5} value={form[code][p.key]} lang={code} onChange={(e) => setText(code, p.key, e.target.value)}
                    className={inputClass} aria-describedby={`cg-${code}-${p.key}-hint`} />
                  <p id={`cg-${code}-${p.key}-hint`} className="mt-1 text-xs text-ink-muted">{p.hint}</p>
                </div>
              ))}
            </fieldset>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="min-h-5 text-sm">
            {error && <p role="alert" className="text-danger-text">{error}</p>}
            {notice && <p role="status" className="text-brand-text">{notice}</p>}
          </div>
          <div className="flex gap-2">
            {!isNew && (
              <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-4 py-2 text-sm font-medium text-danger-text hover:bg-danger-bg">
                <Trash2 size={15} aria-hidden="true" /> Delete
              </button>
            )}
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
              {saving ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Save size={15} aria-hidden="true" />} Save guide
            </button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={confirmDelete}
        title={`Delete the ${form.country} guide?`}
        message="It disappears from the country page straight away. This cannot be undone."
        confirmLabel="Delete guide"
        danger
        busy={deleting}
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
