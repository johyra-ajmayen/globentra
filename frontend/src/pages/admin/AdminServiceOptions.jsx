import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import { SERVICE_ADMIN_NAMES, SERVICES } from "../../lib/services";

// Admin -> Service options: the packages shown under "Popular options" on each service page
// (e.g. "Knee replacement in Chennai"). Describe them by place, never as a partner of a named
// hospital or company, and give costs as estimates in taka. Drafts are hidden from visitors.

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";
const button = "inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium text-ink hover:border-brand-text hover:text-brand-text disabled:opacity-50";
const taka = (v) => `৳${new Intl.NumberFormat("en-IN").format(v)}`;
const costLabel = (o) => {
  if (o.costFrom == null && o.costTo == null) return "No cost given (shows “Ask us”)";
  if (o.costFrom === 0 && !o.costTo) return "Free";
  if (o.costFrom != null && o.costTo != null) return `${taka(o.costFrom)} – ${taka(o.costTo)}`;
  return o.costFrom != null ? `From ${taka(o.costFrom)}` : `Up to ${taka(o.costTo)}`;
};

const blank = (service) => ({
  service, title: "", country: "", city: "", summary: "", includes: "", costFrom: "", costTo: "",
  costNote: "", duration: "", tag: "", status: "published", sortOrder: "0",
  bn: { title: "", city: "", summary: "", includes: "", costNote: "", duration: "", tag: "" },
});
// The Bangla version's one-line and paragraph fields ("includes" is a list, one item per line).
const BN_TEXT = ["title", "city", "summary", "costNote", "duration", "tag"];
const lines = (text) => text.split("\n").map((s) => s.trim()).filter(Boolean);
const toForm = (o) => ({
  ...blank(o.service), ...o, includes: (o.includes || []).join("\n"),
  costFrom: o.costFrom ?? "", costTo: o.costTo ?? "", sortOrder: String(o.sortOrder ?? 0),
  bn: { ...Object.fromEntries(BN_TEXT.map((k) => [k, o.bn?.[k] || ""])), includes: (o.bn?.includes || []).join("\n") },
});
const toBody = (f) => ({
  service: f.service, title: f.title.trim(), country: f.country.trim(), city: f.city.trim(), summary: f.summary.trim(),
  includes: lines(f.includes),
  costFrom: f.costFrom === "" ? null : Number(f.costFrom), costTo: f.costTo === "" ? null : Number(f.costTo),
  costNote: f.costNote.trim(), duration: f.duration.trim(), tag: f.tag.trim(), status: f.status, sortOrder: Number(f.sortOrder) || 0,
  bn: { ...Object.fromEntries(BN_TEXT.map((k) => [k, f.bn[k].trim()])), includes: lines(f.bn.includes) },
});

export default function AdminServiceOptions() {
  const [params, setParams] = useSearchParams();
  const service = SERVICES.some((s) => s.kind === params.get("service")) ? params.get("service") : "medical";
  const [reload, setReload] = useState(0);
  const loadKey = `${service}|${reload}`;
  const [result, setResult] = useState({ key: "", data: null, error: "" });
  const [form, setForm] = useState(null); // null = closed; has _id when editing
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    let ignore = false;
    api(`/admin/service-options?service=${service}`)
      .then((data) => { if (!ignore) setResult({ key: loadKey, data, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: loadKey, data: null, error: err.message }); });
    return () => { ignore = true; };
  }, [service, loadKey]);

  const loading = result.key !== loadKey;
  const data = result.data;
  const field = (key) => ({ id: `so-${key}`, value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  // A field of the Bangla version (form.bn).
  const bnField = (key) => ({ id: `so-bn-${key}`, lang: "bn", value: form.bn[key], onChange: (e) => setForm({ ...form, bn: { ...form.bn, [key]: e.target.value } }) });

  function chooseService(kind) {
    setForm(null);
    setParams({ service: kind });
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const body = toBody(form);
      if (form._id) await api(`/admin/service-options/${form._id}`, { method: "PATCH", body });
      else await api("/admin/service-options", { method: "POST", body });
      setForm(null);
      setReload((n) => n + 1);
    } catch (err) {
      setFormError(err.message);
    }
    setSaving(false);
  }

  async function setStatus(option, status) {
    setBusyId(option._id);
    setActionError("");
    try {
      await api(`/admin/service-options/${option._id}`, { method: "PATCH", body: { status } });
      setReload((n) => n + 1);
    } catch (err) {
      setActionError(err.message);
    }
    setBusyId("");
  }

  async function remove() {
    setBusyId(deleting._id);
    setActionError("");
    try {
      await api(`/admin/service-options/${deleting._id}`, { method: "DELETE" });
      setReload((n) => n + 1);
    } catch (err) {
      setActionError(err.message);
    }
    setDeleting(null);
    setBusyId("");
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Service options</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            The packages shown under “Popular options” on each service page. Describe them by place (“a large private hospital in Chennai”),
            never as a partner of a named hospital or company, and give costs as estimates in taka. Drafts are hidden from visitors.
          </p>
        </div>
        {!form && (
          <button type="button" onClick={() => { setFormError(""); setForm(blank(service)); }}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
            <Plus size={16} aria-hidden="true" /> Add an option
          </button>
        )}
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Service">
        {SERVICES.map(({ kind, icon: Icon }) => {
          const counts = data?.counts?.[kind];
          return (
            <button key={kind} type="button" aria-pressed={service === kind} onClick={() => chooseService(kind)}
              className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${service === kind ? "border-brand-text bg-brand-soft text-brand-text" : "border-line bg-surface text-ink hover:border-brand-text"}`}>
              <Icon size={16} aria-hidden="true" /> {SERVICE_ADMIN_NAMES[kind]}
              {counts && <span className="text-xs text-ink-muted">({counts.published} shown{counts.total > counts.published ? `, ${counts.total - counts.published} draft` : ""})</span>}
            </button>
          );
        })}
      </div>

      {form && (
        <form onSubmit={save} aria-labelledby="so-form-title" className="space-y-4 rounded-xl border border-line bg-surface p-5">
          <h2 id="so-form-title" className="text-lg font-semibold text-ink">
            {form._id ? `Edit “${form.title}”` : `New ${SERVICE_ADMIN_NAMES[form.service].toLowerCase()} option`}
          </h2>
          {formError && <p role="alert" className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-text">{formError}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="so-title" className="mb-1 block text-sm font-medium text-ink">Title</label>
              <input {...field("title")} required maxLength={120} placeholder="Knee replacement in Chennai" className={inputClass} />
            </div>
            <div>
              <label htmlFor="so-country" className="mb-1 block text-sm font-medium text-ink">Country <span className="font-normal text-ink-muted">(empty = online or any)</span></label>
              <input {...field("country")} maxLength={60} placeholder="India" className={inputClass} />
            </div>
            <div>
              <label htmlFor="so-city" className="mb-1 block text-sm font-medium text-ink">City <span className="font-normal text-ink-muted">(optional)</span></label>
              <input {...field("city")} maxLength={60} placeholder="Chennai" className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="so-summary" className="mb-1 block text-sm font-medium text-ink">Summary</label>
              <textarea {...field("summary")} required minLength={10} maxLength={500} rows={3} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="so-includes" className="mb-1 block text-sm font-medium text-ink">What's included <span className="font-normal text-ink-muted">(one per line, up to 8)</span></label>
              <textarea {...field("includes")} rows={4} className={inputClass} />
            </div>
            <div>
              <label htmlFor="so-costFrom" className="mb-1 block text-sm font-medium text-ink">Lowest cost (৳) <span className="font-normal text-ink-muted">(optional)</span></label>
              <input {...field("costFrom")} type="number" min={0} step={1} inputMode="numeric" className={inputClass} />
            </div>
            <div>
              <label htmlFor="so-costTo" className="mb-1 block text-sm font-medium text-ink">Highest cost (৳) <span className="font-normal text-ink-muted">(optional)</span></label>
              <input {...field("costTo")} type="number" min={0} step={1} inputMode="numeric" className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="so-costNote" className="mb-1 block text-sm font-medium text-ink">Cost note <span className="font-normal text-ink-muted">(what's in or out of the estimate)</span></label>
              <input {...field("costNote")} maxLength={160} className={inputClass} />
            </div>
            <div>
              <label htmlFor="so-duration" className="mb-1 block text-sm font-medium text-ink">How long <span className="font-normal text-ink-muted">(optional)</span></label>
              <input {...field("duration")} maxLength={60} placeholder="2–3 weeks" className={inputClass} />
            </div>
            <div>
              <label htmlFor="so-tag" className="mb-1 block text-sm font-medium text-ink">Tag <span className="font-normal text-ink-muted">(optional, e.g. Popular)</span></label>
              <input {...field("tag")} maxLength={30} className={inputClass} />
            </div>
            <div>
              <label htmlFor="so-status" className="mb-1 block text-sm font-medium text-ink">Shown to visitors?</label>
              <select {...field("status")} className={inputClass}>
                <option value="published">Yes, published</option>
                <option value="draft">No, keep as a draft</option>
              </select>
            </div>
            <div>
              <label htmlFor="so-sortOrder" className="mb-1 block text-sm font-medium text-ink">Order <span className="font-normal text-ink-muted">(lower comes first)</span></label>
              <input {...field("sortOrder")} type="number" min={0} max={9999} step={1} className={inputClass} />
            </div>
          </div>
          <fieldset className="rounded-lg border border-line p-4">
            <legend className="px-1 text-sm font-semibold text-ink">Bangla version</legend>
            <p className="mb-3 text-sm text-ink-muted">Shown to visitors reading in Bangla. Any field left empty shows the English text instead. Country names are translated automatically.</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="so-bn-title" className="mb-1 block text-sm font-medium text-ink">Title in Bangla</label>
                <input {...bnField("title")} maxLength={150} className={inputClass} />
              </div>
              <div>
                <label htmlFor="so-bn-city" className="mb-1 block text-sm font-medium text-ink">City in Bangla</label>
                <input {...bnField("city")} maxLength={60} className={inputClass} />
              </div>
              <div>
                <label htmlFor="so-bn-tag" className="mb-1 block text-sm font-medium text-ink">Tag in Bangla</label>
                <input {...bnField("tag")} maxLength={30} className={inputClass} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="so-bn-summary" className="mb-1 block text-sm font-medium text-ink">Summary in Bangla</label>
                <textarea {...bnField("summary")} maxLength={700} rows={3} className={inputClass} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="so-bn-includes" className="mb-1 block text-sm font-medium text-ink">What's included, in Bangla <span className="font-normal text-ink-muted">(one per line)</span></label>
                <textarea {...bnField("includes")} rows={4} className={inputClass} />
              </div>
              <div>
                <label htmlFor="so-bn-costNote" className="mb-1 block text-sm font-medium text-ink">Cost note in Bangla</label>
                <input {...bnField("costNote")} maxLength={200} className={inputClass} />
              </div>
              <div>
                <label htmlFor="so-bn-duration" className="mb-1 block text-sm font-medium text-ink">How long, in Bangla</label>
                <input {...bnField("duration")} maxLength={80} className={inputClass} />
              </div>
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className="inline-flex min-h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
              {saving ? "Saving…" : form._id ? "Save changes" : "Add option"}
            </button>
            <button type="button" onClick={() => setForm(null)} className={button}>Cancel</button>
          </div>
        </form>
      )}

      {actionError && <p role="alert" className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-text">{actionError}</p>}
      {result.error && !loading && <p role="alert" className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-text">{result.error}</p>}
      {loading && <p role="status" className="text-sm text-ink-muted">Loading…</p>}

      {!loading && data && data.options.length === 0 && (
        <p className="rounded-xl border border-dashed border-line bg-surface p-8 text-center text-sm text-ink-muted">
          No options for {SERVICE_ADMIN_NAMES[service].toLowerCase()} yet. Until you add some, the service page shows only the request form.
        </p>
      )}

      {!loading && data && data.options.length > 0 && (
        <ul className="space-y-3">
          {data.options.map((o) => (
            <li key={o._id} className={`rounded-xl border border-line bg-surface p-4 ${o.status === "draft" ? "opacity-80" : ""}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{o.title}</p>
                  <p className="mt-0.5 text-sm text-ink-muted">
                    {o.country ? [o.city, o.country].filter(Boolean).join(", ") : "Online or any country"} · {costLabel(o)}{o.duration ? ` · ${o.duration}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {o.tag && <Badge tone="brand">{o.tag}</Badge>}
                  {o.status === "draft" ? <Badge tone="warm">Draft</Badge> : <Badge>Shown</Badge>}
                  {o.bn?.title ? <Badge>In Bangla</Badge> : <Badge tone="warm">No Bangla yet</Badge>}
                  {o.sample && <Badge>Starter set</Badge>}
                </div>
              </div>
              <p className="mt-2 text-sm text-ink">{o.summary}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => { setFormError(""); setForm(toForm(o)); window.scrollTo?.({ top: 0, behavior: "smooth" }); }} className={button}>
                  <Pencil size={15} aria-hidden="true" /> Edit<span className="sr-only">: {o.title}</span>
                </button>
                {o.status === "draft" ? (
                  <button type="button" disabled={busyId === o._id} onClick={() => setStatus(o, "published")} className={button}>
                    <Eye size={15} aria-hidden="true" /> Publish<span className="sr-only">: {o.title}</span>
                  </button>
                ) : (
                  <button type="button" disabled={busyId === o._id} onClick={() => setStatus(o, "draft")} className={button}>
                    <EyeOff size={15} aria-hidden="true" /> Hide<span className="sr-only">: {o.title}</span>
                  </button>
                )}
                <button type="button" disabled={busyId === o._id} onClick={() => setDeleting(o)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-danger-text hover:border-danger-text disabled:opacity-50">
                  <Trash2 size={15} aria-hidden="true" /> Delete<span className="sr-only">: {o.title}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this option?"
        message={deleting ? `“${deleting.title}” will be removed from the ${SERVICE_ADMIN_NAMES[deleting.service].toLowerCase()} page. To only hide it, use Hide instead.` : ""}
        confirmLabel="Delete"
        danger
        busy={Boolean(deleting && busyId === deleting._id)}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
