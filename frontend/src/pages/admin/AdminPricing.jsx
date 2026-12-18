import { useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import { formatMoney } from "../../lib/money";
import { serviceTypeLabels } from "../../lib/documentOptions";
import AdminServicePackages from "./AdminServicePackages";

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

const DEFAULT_DESCRIPTIONS = {
  check: "Detailed review of your draft with our standard checklist and written feedback.",
  correction: "We edit and polish your draft and return a corrected file.",
  make: "We write a tailored first draft from your brief.",
};

// The editor for one service's price.
function PriceCard({ serviceType, price, onSaved }) {
  const [form, setForm] = useState({
    title: price?.title || serviceTypeLabels[serviceType] || serviceType,
    description: price?.description || DEFAULT_DESCRIPTIONS[serviceType] || "",
    amount: price ? String(price.amount) : "",
    urgentSurcharge: price ? String(price.urgentSurcharge || 0) : "0",
    currency: price?.currency || "BDT",
    isActive: price ? price.isActive : true,
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ tone: "", text: "" });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage({ tone: "", text: "" });
    const amount = Number(form.amount);
    const urgentSurcharge = Number(form.urgentSurcharge || 0);
    if (form.amount === "" || !Number.isInteger(amount) || amount < 0) {
      return setMessage({ tone: "error", text: "Price must be a whole number (0 or more)." });
    }
    if (!Number.isInteger(urgentSurcharge) || urgentSurcharge < 0) {
      return setMessage({ tone: "error", text: "Urgent surcharge must be a whole number (0 or more)." });
    }
    setSaving(true);
    try {
      const data = await api(`/admin/pricing/${serviceType}`, {
        method: "PUT",
        body: { ...form, amount, urgentSurcharge },
      });
      onSaved(serviceType, data.price);
      setMessage({ tone: "ok", text: "Saved. New requests use this price; existing orders keep theirs." });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    }
    setSaving(false);
  }

  const isFree = !price || !price.isActive || price.amount === 0;

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-line bg-surface p-5" noValidate>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-sans text-base font-semibold text-ink">{serviceTypeLabels[serviceType] || serviceType}</h2>
          <p className="text-xs text-ink-muted">
            Currently: {isFree ? "free" : `${formatMoney(price.amount, price.currency)}${price.urgentSurcharge ? ` (+${formatMoney(price.urgentSurcharge, price.currency)} urgent)` : ""}`}
          </p>
        </div>
        <Badge tone={isFree ? "muted" : "brand"}>{isFree ? "Free" : "Paid"}</Badge>
      </div>

      <div className="mt-4 space-y-3">
        <div>
          <label htmlFor={`${serviceType}-title`} className="mb-1 block text-sm font-medium text-ink">Name shown to customers</label>
          <input id={`${serviceType}-title`} value={form.title} onChange={set("title")} maxLength={80} className={inputClass} />
        </div>
        <div>
          <label htmlFor={`${serviceType}-desc`} className="mb-1 block text-sm font-medium text-ink">What is included</label>
          <textarea id={`${serviceType}-desc`} rows={2} value={form.description} onChange={set("description")} maxLength={500} className={inputClass} />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor={`${serviceType}-amount`} className="mb-1 block text-sm font-medium text-ink">Price *</label>
            <input id={`${serviceType}-amount`} type="number" min="0" step="1" inputMode="numeric" value={form.amount} onChange={set("amount")} className={inputClass} placeholder="e.g. 1500" />
          </div>
          <div>
            <label htmlFor={`${serviceType}-urgent`} className="mb-1 block text-sm font-medium text-ink">Urgent surcharge</label>
            <input id={`${serviceType}-urgent`} type="number" min="0" step="1" inputMode="numeric" value={form.urgentSurcharge} onChange={set("urgentSurcharge")} className={inputClass} />
          </div>
          <div>
            <label htmlFor={`${serviceType}-currency`} className="mb-1 block text-sm font-medium text-ink">Currency</label>
            <select id={`${serviceType}-currency`} value={form.currency} onChange={set("currency")} className={inputClass}>
              <option value="BDT">BDT (taka)</option>
              <option value="USD">USD</option>
            </select>
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input type="checkbox" checked={form.isActive} onChange={set("isActive")} className="h-4 w-4 accent-brand" />
          Charge for this service (untick to make it free)
        </label>
      </div>

      {message.text && (
        <p role={message.tone === "error" ? "alert" : "status"}
          className={`mt-3 rounded-lg px-3 py-2 text-sm ${message.tone === "error" ? "bg-danger-bg text-danger-text" : "bg-brand-soft text-brand-text"}`}>
          {message.text}
        </p>
      )}

      <div className="mt-4 flex justify-end">
        <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          Save price
        </button>
      </div>
    </form>
  );
}

// Offers (% off chosen services between two dates). The server applies the best running offer
// to new orders; existing orders keep their amount.
const SERVICE_IDS = ["check", "correction", "make"];
const toDateInput = (iso) => (iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }) : "");
// Start of the start day / end of the end day, in Bangladesh time (UTC+6).
const startOfDay = (d) => new Date(`${d}T00:00:00+06:00`).toISOString();
const endOfDay = (d) => new Date(`${d}T23:59:59+06:00`).toISOString();
const fmtDay = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const EMPTY_OFFER = { title: "", description: "", percentOff: "15", services: ["check", "correction", "make"], startsAt: "", endsAt: "", isActive: true };

function offerState(o, now) {
  if (!o.isActive) return { label: "Paused", tone: "muted" };
  if (new Date(o.startsAt).getTime() > now) return { label: "Scheduled", tone: "warm" };
  if (new Date(o.endsAt).getTime() <= now) return { label: "Ended", tone: "muted" };
  return { label: "Running", tone: "brand" };
}

function OfferForm({ initial, onSaved, onCancel }) {
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const toggleService = (id) => setForm((f) => ({ ...f, services: f.services.includes(id) ? f.services.filter((s) => s !== id) : [...f.services, id] }));
  const idp = initial._id || "new";

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    const percentOff = Number(form.percentOff);
    if (form.title.trim().length < 3) return setError("Give the offer a title.");
    if (!Number.isInteger(percentOff) || percentOff < 5 || percentOff > 70) return setError("Discount must be a whole number from 5 to 70.");
    if (form.services.length === 0) return setError("Choose at least one service.");
    if (!form.startsAt || !form.endsAt) return setError("Choose a start and an end date.");
    if (form.endsAt < form.startsAt) return setError("The end date must be on or after the start date.");
    setSaving(true);
    try {
      const body = { ...form, percentOff, startsAt: startOfDay(form.startsAt), endsAt: endOfDay(form.endsAt) };
      delete body._id;
      const data = await api(initial._id ? `/admin/offers/${initial._id}` : "/admin/offers", { method: initial._id ? "PUT" : "POST", body });
      onSaved(data.offer);
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="animate-pop-in space-y-3 rounded-xl border border-brand-text/40 bg-surface p-5">
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
        <div>
          <label htmlFor={`${idp}-otitle`} className="mb-1 block text-sm font-medium text-ink">Offer title *</label>
          <input id={`${idp}-otitle`} value={form.title} onChange={set("title")} maxLength={80} className={inputClass} placeholder="e.g. Winter intake offer" />
        </div>
        <div>
          <label htmlFor={`${idp}-opct`} className="mb-1 block text-sm font-medium text-ink">% off *</label>
          <input id={`${idp}-opct`} type="number" min="5" max="70" step="1" inputMode="numeric" value={form.percentOff} onChange={set("percentOff")} className={inputClass} />
        </div>
      </div>
      <div>
        <label htmlFor={`${idp}-odesc`} className="mb-1 block text-sm font-medium text-ink">Short description</label>
        <textarea id={`${idp}-odesc`} rows={2} value={form.description} onChange={set("description")} maxLength={300} className={inputClass} placeholder="Shown on the Pricing page" />
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-ink">Services *</legend>
        <div className="flex flex-wrap gap-2">
          {SERVICE_IDS.map((id) => (
            <label key={id} className="flex items-center gap-2 rounded-lg border border-line px-3 py-1.5 text-sm text-ink">
              <input type="checkbox" checked={form.services.includes(id)} onChange={() => toggleService(id)} className="h-4 w-4 accent-brand" />
              {serviceTypeLabels[id] || id}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${idp}-ostart`} className="mb-1 block text-sm font-medium text-ink">First day *</label>
          <input id={`${idp}-ostart`} type="date" value={form.startsAt} onChange={set("startsAt")} className={inputClass} />
        </div>
        <div>
          <label htmlFor={`${idp}-oend`} className="mb-1 block text-sm font-medium text-ink">Last day *</label>
          <input id={`${idp}-oend`} type="date" value={form.endsAt} onChange={set("endsAt")} className={inputClass} />
        </div>
      </div>
      <p className="text-xs text-ink-muted">Days are in Bangladesh time: the offer runs from the start of the first day to the end of the last day.</p>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={form.isActive} onChange={set("isActive")} className="h-4 w-4 accent-brand" />
        Active (untick to pause)
      </label>
      {error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-raised">Cancel</button>
        <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          {initial._id ? "Save offer" : "Create offer"}
        </button>
      </div>
    </form>
  );
}

function OffersSection() {
  const [now] = useState(() => Date.now());
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, offers: [], error: "" });
  const [editing, setEditing] = useState(null); // null | "new" | offer id
  const [toDelete, setToDelete] = useState(null);
  const [notice, setNotice] = useState("");
  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/admin/offers")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, offers: data.offers, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, offers: [], error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  const handleSaved = (offer) => {
    setEditing(null);
    setNotice(`Saved "${offer.title}". New requests get it while it runs; existing orders keep their amount.`);
    setReloadKey((k) => k + 1);
  };

  async function handleDelete() {
    const offer = toDelete;
    setToDelete(null);
    try {
      await api(`/admin/offers/${offer._id}`, { method: "DELETE" });
      setNotice(`Deleted "${offer.title}". Orders that used it keep their discount.`);
      setReloadKey((k) => k + 1);
    } catch (err) {
      setNotice(err.message);
    }
  }

  const today = toDateInput(new Date(now).toISOString());
  const inTwoWeeks = toDateInput(new Date(now + 14 * 86400000).toISOString());

  return (
    <section aria-labelledby="offers-title" className="mt-10">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="offers-title" className="text-xl font-semibold text-ink">Offers</h2>
          <p className="text-sm text-ink-muted">Time-limited discounts. They show on the Pricing page with their end date and are applied automatically at checkout (the biggest one wins).</p>
        </div>
        {editing !== "new" && (
          <button onClick={() => { setNotice(""); setEditing("new"); }} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">
            <Plus size={16} aria-hidden="true" /> New offer
          </button>
        )}
      </div>

      <div aria-live="polite">{notice && <p role="status" className="mb-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">{notice}</p>}</div>

      {editing === "new" && (
        <div className="mb-4">
          <OfferForm initial={{ ...EMPTY_OFFER, startsAt: today, endsAt: inTwoWeeks }} onSaved={handleSaved} onCancel={() => setEditing(null)} />
        </div>
      )}

      {loading && <div className="h-24 animate-pulse rounded-xl bg-line" />}
      {!loading && result.error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
        </div>
      )}
      {!loading && !result.error && result.offers.length === 0 && editing !== "new" && (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-ink-muted">No offers yet. Create one to show a discount on the Pricing page.</p>
      )}
      {!loading && !result.error && result.offers.length > 0 && (
        <ul className="space-y-3">
          {result.offers.map((o) => {
            const state = offerState(o, now);
            return editing === o._id ? (
              <li key={o._id}>
                <OfferForm
                  initial={{ _id: o._id, title: o.title, description: o.description || "", percentOff: String(o.percentOff), services: o.services, startsAt: toDateInput(o.startsAt), endsAt: toDateInput(o.endsAt), isActive: o.isActive }}
                  onSaved={handleSaved}
                  onCancel={() => setEditing(null)}
                />
              </li>
            ) : (
              <li key={o._id} className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-surface p-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-warm text-sm font-bold text-[#282333]">{o.percentOff}%</span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-ink"><span>{o.title}</span> <Badge tone={state.tone}>{state.label}</Badge></p>
                  <p className="text-xs text-ink-muted">
                    {o.services.map((s) => serviceTypeLabels[s] || s).join(", ")} · {fmtDay(o.startsAt)} – {fmtDay(o.endsAt)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => { setNotice(""); setEditing(o._id); }} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-raised">
                    <Pencil size={14} aria-hidden="true" /> Edit <span className="sr-only">{o.title}</span>
                  </button>
                  <button onClick={() => setToDelete(o)} className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-danger-text hover:bg-danger-bg">
                    <Trash2 size={14} aria-hidden="true" /> Delete <span className="sr-only">{o.title}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this offer?"
        message={toDelete ? `"${toDelete.title}" will stop at once and disappear from the Pricing page. Orders that already used it keep their discount.` : ""}
        confirmLabel="Delete offer"
        danger
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </section>
  );
}

export default function AdminPricing() {
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, services: [], testMode: true, error: "" });
  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/admin/pricing")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, services: data.services, testMode: data.testMode, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, services: [], testMode: true, error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  const handleSaved = (serviceType, price) =>
    setResult((r) => ({ ...r, services: r.services.map((s) => (s.serviceType === serviceType ? { ...s, price } : s)) }));

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-2xl font-semibold text-ink">Pricing</h1>
        <p className="text-sm text-ink-muted">
          Prices for Document Studio services. A service without a price is free. Amounts are whole units (e.g. 1500 = BDT 1,500).
        </p>
      </div>


      {loading && <div className="grid gap-4 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-96 animate-pulse rounded-xl bg-line" />)}</div>}

      {!loading && result.error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
        </div>
      )}

      {!loading && !result.error && (
        <div className="grid gap-4 lg:grid-cols-3">
          {result.services.map((s) => (
            <PriceCard key={s.serviceType} serviceType={s.serviceType} price={s.price} onSaved={handleSaved} />
          ))}
        </div>
      )}

      <OffersSection />
      <AdminServicePackages />
    </div>
  );
}
