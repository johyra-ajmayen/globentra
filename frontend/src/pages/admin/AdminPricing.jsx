import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import TestModeNotice from "../../components/TestModeNotice";
import { formatMoney } from "../../lib/money";
import { serviceTypeLabels } from "../../lib/documentOptions";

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

      {result.testMode && <TestModeNotice className="mb-4" />}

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
    </div>
  );
}
