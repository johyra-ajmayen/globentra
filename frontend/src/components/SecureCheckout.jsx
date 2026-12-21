import { useState } from "react";
import { Link } from "react-router";
import { Building2, CheckCircle2, CreditCard, Loader2, LockKeyhole, Smartphone } from "lucide-react";
import { api } from "../lib/api";
import { formatMoney } from "../lib/money";
import { useLanguage } from "../context/LanguageContext";

const METHODS = [
  { key: "mobile", Icon: Smartphone },
  { key: "card", Icon: CreditCard },
  { key: "bank", Icon: Building2 },
];
const PROCESSING_MS = 1800; // a short "processing" step, like a payment gateway

// GLOBENTRA's own payment page (PAYMENT_PROVIDER=sandbox). The customer picks a way to pay and
// confirms. It never asks for card numbers, PINs or one-time codes: nothing sensitive is collected.
// onPaid(order) is called with the paid order.
export default function SecureCheckout({ order, onPaid }) {
  const { t } = useLanguage();
  const [method, setMethod] = useState("mobile");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [paid, setPaid] = useState(null);
  const amount = formatMoney(order.amount, order.currency);

  async function pay(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const [data] = await Promise.all([
        api(`/orders/${order._id}/pay`, { method: "POST", body: { outcome: "success", method } }),
        new Promise((resolve) => setTimeout(resolve, PROCESSING_MS)),
      ]);
      setPaid(data.order);
      onPaid?.(data.order);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  if (paid) {
    return (
      <div role="status" className="mt-6 rounded-2xl border border-line bg-page p-6 text-center">
        <CheckCircle2 size={44} className="mx-auto text-brand-text" aria-hidden="true" />
        <p className="mt-3 text-lg font-semibold text-ink">{t("secure.successTitle")}</p>
        <p className="mt-1 text-sm text-ink-muted">{t("secure.successText", { amount })}</p>
        <p className="mt-3 text-xs text-ink-muted">{t("receipt.reference")}: <span className="font-mono text-ink">{paid.paymentRef}</span></p>
        <Link to={`/orders/${paid._id}/receipt`} className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">
          {t("secure.viewReceipt")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={pay} className="relative mt-6 overflow-hidden rounded-2xl border border-line" aria-busy={busy}>
      <div className="flex items-center justify-between gap-3 bg-brand px-5 py-4 text-white">
        <span className="inline-flex items-center gap-2 text-sm font-semibold">
          <LockKeyhole size={16} aria-hidden="true" /> {t("secure.title")}
        </span>
        <span className="text-lg font-semibold tabular-nums">{amount}</span>
      </div>

      <fieldset className="p-5" disabled={busy}>
        <legend className="sr-only">{t("secure.choose")}</legend>
        <p className="text-sm font-semibold text-ink" aria-hidden="true">{t("secure.choose")}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {METHODS.map(({ key, Icon }) => (
            <label key={key}
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-lavender/60 sm:flex-col sm:items-center sm:text-center ${
                method === key ? "border-brand-text bg-brand-soft" : "border-line bg-surface hover:border-brand-text"
              }`}>
              <input type="radio" name="method" value={key} checked={method === key} onChange={() => setMethod(key)} className="sr-only" />
              <Icon size={22} className="shrink-0 text-brand-text" aria-hidden="true" />
              <span>
                <span className="block font-semibold text-ink">{t(`pay.method.${key}`)}</span>
                <span className="block text-xs text-ink-muted">{t(`secure.hint.${key}`)}</span>
              </span>
            </label>
          ))}
        </div>

        {error && <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}

        <button type="submit" className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60">
          <LockKeyhole size={16} aria-hidden="true" /> {t("secure.pay", { amount })}
        </button>
        <p className="mt-3 text-center text-xs text-ink-muted">{t("secure.note")}</p>
        <p className="mt-2 text-center text-sm">
          <Link to="/orders" className="font-medium text-ink-muted underline hover:text-ink">{t("secure.cancel")}</Link>
        </p>
      </fieldset>

      {busy && (
        <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-surface/95 text-center">
          <Loader2 size={36} className="animate-spin text-brand-text" aria-hidden="true" />
          <p className="font-semibold text-ink">{t("secure.processing")}</p>
          <p className="text-xs text-ink-muted">{t("secure.dontClose")}</p>
        </div>
      )}
    </form>
  );
}
