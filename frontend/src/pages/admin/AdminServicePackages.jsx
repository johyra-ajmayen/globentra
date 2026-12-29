import { useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import { SERVICE_ADMIN_NAMES } from "../../lib/services";

// Admin -> Pricing -> Service packages: GLOBENTRA's help for a service at one fixed price in taka
// (backend models/servicePackage.js). Customers choose one on the service page (it becomes a
// quote on their enquiry, which they accept before paying), or buy it straight away with "Apply
// and pay" on the Pricing page. Changing a price here never changes a quote already sent.

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";
const button = "inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium text-ink hover:border-brand-text hover:text-brand-text";
const SERVICES = ["study", "medical", "travel", "jobs", "academic", "relocation"];
const taka = (n) => `৳${Number(n || 0).toLocaleString("en-IN")}`;
const lines = (text) => text.split("\n").map((l) => l.trim()).filter(Boolean);

// "Day-by-day itinerary | 1200" per line <-> [{ name, price }]
const partsToText = (parts = []) => parts.map((p) => (p.price != null ? `${p.name} | ${p.price}` : p.name)).join("\n");
function textToParts(text) {
  return lines(text).map((line) => {
    const [name, price] = line.split("|").map((x) => x.trim());
    const n = Number(String(price || "").replace(/[^\d]/g, ""));
    return { name, price: price && n > 0 ? n : null };
  });
}

const EMPTY = { service: "study", title: "", summary: "", parts: "", excludes: "", requirements: "", price: "", duration: "", tag: "", status: "published", sortOrder: "0",
  bnTitle: "", bnSummary: "", bnParts: "", bnExcludes: "", bnRequirements: "", bnDuration: "", bnTag: "" };
function toForm(p) {
  if (!p) return EMPTY;
  return {
    service: p.service, title: p.title, summary: p.summary, parts: partsToText(p.parts), excludes: (p.excludes || []).join("\n"), requirements: (p.requirements || []).join("\n"),
    price: String(p.price), duration: p.duration || "", tag: p.tag || "", status: p.status, sortOrder: String(p.sortOrder || 0),
    bnTitle: p.bn?.title || "", bnSummary: p.bn?.summary || "", bnParts: (p.bn?.parts || []).join("\n"), bnExcludes: (p.bn?.excludes || []).join("\n"),
    bnRequirements: (p.bn?.requirements || []).join("\n"),
    bnDuration: p.bn?.duration || "", bnTag: p.bn?.tag || "",
  };
}

function PackageForm({ initial, onSaved, onCancel }) {
  const [form, setForm] = useState(() => toForm(initial));
  const [state, setState] = useState({ saving: false, error: "" });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const idp = initial?._id || "new";
  const parts = textToParts(form.parts);
  const separate = parts.length && parts.every((p) => p.price > 0) ? parts.reduce((s, p) => s + p.price, 0) : null;

  async function save(e) {
    e.preventDefault();
    setState({ saving: true, error: "" });
    const body = {
      service: form.service, title: form.title, summary: form.summary, parts, excludes: lines(form.excludes), requirements: lines(form.requirements),
      price: Number(form.price), duration: form.duration, tag: form.tag, status: form.status, sortOrder: Number(form.sortOrder) || 0,
      bn: { title: form.bnTitle, summary: form.bnSummary, parts: lines(form.bnParts), excludes: lines(form.bnExcludes), requirements: lines(form.bnRequirements), duration: form.bnDuration, tag: form.bnTag },
    };
    try {
      const data = initial?._id
        ? await api(`/admin/service-packages/${initial._id}`, { method: "PATCH", body })
        : await api("/admin/service-packages", { method: "POST", body });
      onSaved(data.package);
    } catch (err) {
      setState({ saving: false, error: err.message });
    }
  }

  const field = (key, label, props = {}) => (
    <div>
      <label htmlFor={`${idp}-${key}`} className="block text-sm font-medium text-ink">{label}</label>
      <input id={`${idp}-${key}`} value={form[key]} onChange={set(key)} className={inputClass} {...props} />
    </div>
  );
  const area = (key, label, hint, props = {}) => (
    <div>
      <label htmlFor={`${idp}-${key}`} className="block text-sm font-medium text-ink">{label}</label>
      <textarea id={`${idp}-${key}`} value={form[key]} onChange={set(key)} rows={3} className={inputClass} aria-describedby={hint ? `${idp}-${key}-hint` : undefined} {...props} />
      {hint && <p id={`${idp}-${key}-hint`} className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );

  return (
    <form onSubmit={save} className="space-y-3 rounded-xl border border-brand/40 bg-surface p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor={`${idp}-service`} className="block text-sm font-medium text-ink">Service</label>
          <select id={`${idp}-service`} value={form.service} onChange={set("service")} className={inputClass}>
            {SERVICES.map((s) => <option key={s} value={s}>{SERVICE_ADMIN_NAMES[s] || s}</option>)}
          </select>
        </div>
        {field("price", "Package price (taka)", { type: "number", min: "0", step: "1", inputMode: "numeric", required: true })}
        <div>
          <label htmlFor={`${idp}-status`} className="block text-sm font-medium text-ink">Shown on the site</label>
          <select id={`${idp}-status`} value={form.status} onChange={set("status")} className={inputClass}>
            <option value="published">Published</option>
            <option value="draft">Hidden (draft)</option>
          </select>
        </div>
      </div>
      {field("title", "Title", { required: true, maxLength: 80, placeholder: "e.g. Complete trip planner" })}
      {area("summary", "Summary", "", { required: true, maxLength: 300, rows: 2 })}
      {area("parts", "What the package includes", `One per line. Add " | price" for its price on its own, e.g. "Day-by-day itinerary | 1200". When every line has a price, the site shows the one-by-one total${separate ? ` (now ${taka(separate)})` : ""}.`)}
      {area("excludes", "Not included", "One per line, e.g. visa fees, tickets, hospital bills. Be clear about third-party costs.")}
      {area("requirements", "Documents the customer needs", "One per line, at most 8, e.g. passport, transcripts. Shown on the package and the Apply page.")}
      <div className="grid gap-3 sm:grid-cols-3">
        {field("duration", "How long it takes", { maxLength: 60, placeholder: "About 5 working days" })}
        {field("tag", "Label (optional)", { maxLength: 30, placeholder: "Most chosen" })}
        {field("sortOrder", "Order (smaller first)", { type: "number", min: "0", step: "1" })}
      </div>
      <details className="rounded-lg border border-line p-3">
        <summary className="cursor-pointer text-sm font-medium text-ink">Bangla version (shown to visitors reading in Bangla)</summary>
        <div className="mt-3 space-y-3">
          {field("bnTitle", "Bangla title", { maxLength: 100 })}
          {area("bnSummary", "Bangla summary", "", { maxLength: 420, rows: 2 })}
          {area("bnParts", "Bangla: what the package includes", "Same lines, same order as the English ones, without prices.")}
          {area("bnExcludes", "Bangla: not included", "Same lines, same order as the English ones.")}
          {area("bnRequirements", "Bangla: documents the customer needs", "Same lines, same order as the English ones.")}
          <div className="grid gap-3 sm:grid-cols-2">
            {field("bnDuration", "Bangla: how long it takes", { maxLength: 80 })}
            {field("bnTag", "Bangla label", { maxLength: 30 })}
          </div>
        </div>
      </details>
      {state.error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={state.saving} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {state.saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />} Save package
        </button>
        <button type="button" onClick={onCancel} className={button}>Cancel</button>
      </div>
    </form>
  );
}

export default function AdminServicePackages() {
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, packages: [], error: "" });
  const [editing, setEditing] = useState(null); // null | "new" | package id
  const [toDelete, setToDelete] = useState(null);
  const [notice, setNotice] = useState("");
  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/admin/service-packages")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, packages: data.packages || [], error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, packages: [], error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  const saved = (p) => {
    setEditing(null);
    setNotice(`Saved "${p.title}". Quotes already sent keep their price.`);
    setReloadKey((k) => k + 1);
  };
  async function toggle(p) {
    try {
      await api(`/admin/service-packages/${p._id}`, { method: "PATCH", body: { status: p.status === "published" ? "draft" : "published" } });
      setNotice(p.status === "published" ? `"${p.title}" is hidden from the site.` : `"${p.title}" is on the site.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setNotice(err.message);
    }
  }
  async function remove() {
    const p = toDelete;
    setToDelete(null);
    try {
      await api(`/admin/service-packages/${p._id}`, { method: "DELETE" });
      setNotice(`Deleted "${p.title}". Enquiries that chose it keep their quote.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setNotice(err.message);
    }
  }

  return (
    <section aria-labelledby="packages-title" className="mt-10">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="packages-title" className="text-xl font-semibold text-ink">Service packages</h2>
          <p className="mt-1 max-w-2xl text-sm text-ink-muted">
            One fixed price in taka for a set of help (medical, travel, jobs, academic, relocation). Customers choose one on the service page, then accept it on “My enquiries” before paying.
          </p>
        </div>
        {editing !== "new" && (
          <button type="button" onClick={() => setEditing("new")} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
            <Plus size={16} aria-hidden="true" /> Add a package
          </button>
        )}
      </div>
      {notice && <p role="status" className="mb-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">{notice}</p>}
      {editing === "new" && <div className="mb-4"><PackageForm onSaved={saved} onCancel={() => setEditing(null)} /></div>}

      {loading ? (
        <div className="h-40 animate-pulse rounded-xl bg-line" aria-busy="true" />
      ) : result.error ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
        </div>
      ) : result.packages.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-ink-muted">
          No packages yet. Add one, or run <code>npm run packages -- --add</code> in the backend for the five starting packages.
        </p>
      ) : (
        <ul className="space-y-3">
          {result.packages.map((p) => (
            <li key={p._id}>
              {editing === p._id ? (
                <PackageForm initial={p} onSaved={saved} onCancel={() => setEditing(null)} />
              ) : (
                <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-ink-muted">{SERVICE_ADMIN_NAMES[p.service] || p.service}</p>
                    <p className="font-semibold text-ink">{p.title} · {taka(p.price)}</p>
                    <p className="mt-1 text-xs text-ink-muted">
                      {p.parts.length} part{p.parts.length === 1 ? "" : "s"}
                      {p.separateTotal ? ` · ${taka(p.separateTotal)} one by one` : ""}
                      {p.duration ? ` · ${p.duration}` : ""}
                      {p.bn?.title ? " · Bangla version" : " · no Bangla version"}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={p.status === "published" ? "brand" : "muted"}>{p.status === "published" ? "On the site" : "Hidden"}</Badge>
                    <button type="button" onClick={() => setEditing(p._id)} aria-label={`Edit ${p.title}`} className={button}><Pencil size={14} aria-hidden="true" /> Edit</button>
                    <button type="button" onClick={() => toggle(p)} aria-label={`${p.status === "published" ? "Hide" : "Publish"} ${p.title}`} className={button}>
                      {p.status === "published" ? <><EyeOff size={14} aria-hidden="true" /> Hide</> : <><Eye size={14} aria-hidden="true" /> Publish</>}
                    </button>
                    <button type="button" onClick={() => setToDelete(p)} aria-label={`Delete ${p.title}`} className={`${button} text-danger-text`}><Trash2 size={14} aria-hidden="true" /> Delete</button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this package?"
        message={toDelete ? `"${toDelete.title}" will no longer be offered. Enquiries that already chose it keep their quote and price.` : ""}
        confirmLabel="Delete package"
        danger
        onConfirm={remove}
        onCancel={() => setToDelete(null)}
      />
    </section>
  );
}
