import { useState } from "react";
import { Link } from "react-router";
import { Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { useLanguage } from "../context/LanguageContext";

const fmtDate = (iso, lang) => new Date(iso).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

// On a paid order: ask for a refund (with a reason), then see whether it is waiting or declined.
// An approved request turns the order into "Refunded", shown by the checkout page itself.
// onChange(order) receives the updated order.
export default function RefundRequest({ order, onChange }) {
  const { t, lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = order.refundRequest || {};

  async function send(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const data = await api(`/orders/${order._id}/refund-request`, { method: "POST", body: { reason } });
      setOpen(false);
      setReason("");
      onChange?.(data.order);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  if (request.status === "requested") {
    return (
      <p role="status" className="mt-5 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">
        {t("refundReq.waiting", { date: request.requestedAt ? fmtDate(request.requestedAt, lang) : "" })}
      </p>
    );
  }

  return (
    <div className="mt-5 border-t border-line pt-4 text-sm">
      {request.status === "declined" && (
        <p className="mb-3 rounded-lg bg-page px-3 py-2 text-ink">
          {t("refundReq.declined", { reason: request.declineReason })}
        </p>
      )}
      {!open ? (
        <p className="text-ink-muted">
          {t("refundReq.question")}{" "}
          <button type="button" onClick={() => setOpen(true)} className="font-semibold text-brand-text underline">{t("refundReq.button")}</button>
        </p>
      ) : (
        <form onSubmit={send} className="space-y-3">
          <label htmlFor="refund-reason" className="block font-semibold text-ink">{t("refundReq.label")}</label>
          <textarea id="refund-reason" value={reason} onChange={(e) => setReason(e.target.value)} required minLength={5} maxLength={500} rows={3}
            aria-describedby="refund-help"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40" />
          <p id="refund-help" className="text-xs text-ink-muted">
            {t("refundReq.help")} <Link to="/refund-policy" className="underline">{t("footer.refund")}</Link>
          </p>
          {error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-danger-text">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-brand px-4 font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
              {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} {t("refundReq.send")}
            </button>
            <button type="button" onClick={() => { setOpen(false); setError(""); }} className="min-h-10 rounded-lg border border-line px-4 text-ink">{t("common.cancel")}</button>
          </div>
        </form>
      )}
    </div>
  );
}
