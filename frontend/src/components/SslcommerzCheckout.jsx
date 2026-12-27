import { useState } from "react";
import { Link } from "react-router";
import { Loader2, LockKeyhole, ReceiptText } from "lucide-react";
import { api } from "../lib/api";
import { formatMoney } from "../lib/money";
import { useLanguage } from "../context/LanguageContext";
import PaymentMethods from "./PaymentMethods";

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

// Real payment (Module 28): SSLCommerz needs a few billing details, then the student pays on
// SSLCommerz's own secure page (card, bKash, Nagad, Rocket or bank). GLOBENTRA never sees card
// or wallet details; the billing details are passed to SSLCommerz and not stored.
// Before paying, the main points of the Refund Policy are shown, and the student must tick
// "I have read and agree"; the server refuses the payment without it and keeps when it was accepted.
export default function SslcommerzCheckout({ order }) {
  const { t } = useLanguage();
  const [form, setForm] = useState({ phone: "", address: "", city: "", postcode: "" });
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function pay(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await api(`/orders/${order._id}/checkout`, { method: "POST", body: { ...form, acceptRefundPolicy: agreed } });
      window.location.assign(data.url); // SSLCommerz's secure payment page
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const field = (key, label, extra = {}) => (
    <div>
      <label htmlFor={`pay-${key}`} className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</label>
      <input id={`pay-${key}`} value={form[key]} onChange={set(key)} required className={inputClass} {...extra} />
    </div>
  );

  return (
    <form onSubmit={pay} className="mt-6 space-y-4">
      <p className="text-sm text-ink-muted">{t("pay.billingIntro")}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {field("phone", t("pay.phone"), { type: "tel", autoComplete: "tel", inputMode: "tel", placeholder: "01XXXXXXXXX", maxLength: 20 })}
        {field("city", t("pay.city"), { autoComplete: "address-level2", maxLength: 50 })}
        <div className="sm:col-span-2">{field("address", t("pay.address"), { autoComplete: "street-address", maxLength: 50 })}</div>
        {field("postcode", t("pay.postcode"), { autoComplete: "postal-code", maxLength: 10 })}
      </div>
      <section aria-labelledby="refund-summary-title" className="rounded-xl border border-line bg-page p-4 text-sm">
        <h2 id="refund-summary-title" className="flex items-center gap-2 text-sm font-semibold text-ink">
          <ReceiptText size={16} aria-hidden="true" className="text-brand-text" /> {t("pay.policy.title")}
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-muted">
          <li>{t("pay.policy.before")}</li>
          <li>{t("pay.policy.after")}</li>
          <li>{t("pay.policy.ours")}</li>
          <li>{t("pay.policy.how")}</li>
        </ul>
        <label className="mt-3 flex items-start gap-2 text-ink">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} required
            className="mt-1 size-4 shrink-0 accent-brand" />
          <span>
            {t("pay.policy.agree")}{" "}
            <Link to="/refund-policy" target="_blank" rel="noopener" className="font-medium text-brand-text underline">{t("footer.refund")}</Link>{" "}
            {t("legal.and")}{" "}
            <Link to="/terms" target="_blank" rel="noopener" className="font-medium text-brand-text underline">{t("footer.terms")}</Link>.
          </span>
        </label>
      </section>
      {error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
      <button
        type="submit"
        disabled={busy || !agreed}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
      >
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <LockKeyhole size={16} aria-hidden="true" />}
        {t("pay.button", { amount: formatMoney(order.amount, order.currency) })}
      </button>
      <p className="text-center text-xs leading-5 text-ink-muted">{t("pay.secureNote")}</p>
      <PaymentMethods className="rounded-lg border border-line p-3" />
    </form>
  );
}
