import { useState } from "react";
import { Link } from "react-router";
import { Check, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { useLanguage } from "../context/LanguageContext";

const fmtDate = (iso, lang) => new Date(iso).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

// The three steps of a refund the customer asked for: requested -> approved -> money sent.
// done = how many steps are finished (1, 2 or 3).
function RefundSteps({ order, lang, t }) {
  const request = order.refundRequest || {};
  const done = order.status === "refunded" ? 3 : request.status === "approved" ? 2 : 1;
  const steps = [
    { label: t("refundReq.step.requested"), date: request.requestedAt },
    { label: t("refundReq.step.approved"), date: done >= 2 ? request.decidedAt : null },
    { label: t("refundReq.step.sent"), date: done >= 3 ? order.refundedAt : null },
  ];
  return (
    <ol aria-label={t("refundReq.stepsLabel")} className="mt-3 grid gap-2 sm:grid-cols-3">
      {steps.map((step, i) => {
        const finished = i < done;
        const current = i === done; // the step we are waiting for
        return (
          <li key={step.label} aria-current={current ? "step" : undefined}
            className={`flex items-start gap-2 rounded-lg border px-3 py-2 ${finished ? "border-brand/40 bg-brand-soft" : current ? "border-brand-text/40 bg-surface" : "border-line bg-surface"}`}>
            <span aria-hidden="true" className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${finished ? "bg-brand text-white" : "border border-line text-ink-muted"}`}>
              {finished ? <Check size={12} /> : i + 1}
            </span>
            <span className="min-w-0">
              <span className={`block font-medium ${finished ? "text-brand-text" : "text-ink"}`}>{step.label}</span>
              <span className="block text-xs text-ink-muted">
                {finished ? (step.date ? fmtDate(step.date, lang) : t("refundReq.step.done")) : current ? t("refundReq.step.waiting") : ""}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

// On a paid order: shows whether the Refund Policy still gives a full refund, lets the customer
// ask for one (with a reason), then follows it step by step: requested -> approved -> money sent.
// Also shown on a refunded order that the customer had asked for (all steps done).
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
      // Keep the policy check we already had: the request does not change it.
      onChange?.({ ...data.order, refundCheck: order.refundCheck });
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  // A refund in progress (or finished): the steps.
  if (request.status === "requested" || request.status === "approved" || (order.status === "refunded" && request.status)) {
    const note = order.status === "refunded"
      ? t("refundReq.sentNote", { ref: order.refundRef || "—" })
      : request.status === "approved" ? t("refundReq.approvedNote") : t("refundReq.waiting");
    return (
      <section aria-label={t("refundReq.title")} className="mt-5 border-t border-line pt-4 text-sm">
        <h2 className="font-semibold text-ink">{t("refundReq.title")}</h2>
        <RefundSteps order={order} lang={lang} t={t} />
        <p role="status" className="mt-3 text-ink-muted">{note}</p>
        {request.status === "approved" && request.approvalNote && order.status !== "refunded" && (
          <p className="mt-2 rounded-lg bg-page px-3 py-2 text-ink">{t("refundReq.teamNote", { note: request.approvalNote })}</p>
        )}
      </section>
    );
  }
  if (order.status !== "paid") return null;

  return (
    <div className="mt-5 border-t border-line pt-4 text-sm">
      {request.status === "declined" && (
        <p className="mb-3 rounded-lg bg-page px-3 py-2 text-ink">
          {t("refundReq.declined", { reason: request.declineReason })}
        </p>
      )}
      {order.refundCheck && (
        <p className="mb-3 text-ink-muted">
          {t(order.refundCheck === "full" ? "refundReq.check.full" : "refundReq.check.review")}{" "}
          <Link to="/refund-policy" className="underline">{t("footer.refund")}</Link>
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
