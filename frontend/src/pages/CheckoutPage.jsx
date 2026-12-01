import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, CheckCircle2, CircleX, Loader2, Receipt } from "lucide-react";
import { api } from "../lib/api";
import Badge from "../components/Badge";
import TestModeNotice from "../components/TestModeNotice";
import { formatMoney, orderStatusLabels, orderStatusTone, PAYABLE_ORDER_STATUSES } from "../lib/money";

const fmtDateTime = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// One line of the summary table.
function Row({ label, value, strong = false }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <dt className={strong ? "font-semibold text-ink" : "text-ink-muted"}>{label}</dt>
      <dd className={`tabular-nums ${strong ? "text-lg font-semibold text-ink" : "text-ink"}`}>{value}</dd>
    </div>
  );
}

// SANDBOX checkout: shows the order and lets the person simulate a successful or failed payment.
// There are deliberately no card fields: a test page must never collect real card details.
export default function CheckoutPage() {
  const { orderId } = useParams();
  const [result, setResult] = useState({ forId: null, order: null, testMode: true, error: "" });
  const [paying, setPaying] = useState(null); // "success" | "fail" while waiting
  const [message, setMessage] = useState({ tone: "", text: "" });

  useEffect(() => {
    let ignore = false;
    api(`/orders/${orderId}`)
      .then((data) => { if (!ignore) setResult({ forId: orderId, order: data.order, testMode: data.testMode, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ forId: orderId, order: null, testMode: true, error: err.message }); });
    return () => { ignore = true; };
  }, [orderId]);

  const loading = result.forId !== orderId;
  const order = result.order;
  const payable = order && PAYABLE_ORDER_STATUSES.includes(order.status);

  async function simulate(outcome) {
    setMessage({ tone: "", text: "" });
    setPaying(outcome);
    try {
      const data = await api(`/orders/${orderId}/pay`, { method: "POST", body: { outcome } });
      setResult((r) => ({ ...r, order: data.order }));
      setMessage({ tone: "success", text: "Payment successful. Our team will start on your request." });
    } catch (err) {
      // A simulated decline answers 402 with the reason; reload the order to show its new status.
      setMessage({ tone: "error", text: err.message });
      api(`/orders/${orderId}`).then((data) => setResult((r) => ({ ...r, order: data.order }))).catch(() => {});
    }
    setPaying(null);
  }

  return (
    <div className="mx-auto max-w-xl px-6 py-10">
      <Link to="/orders" className="inline-flex items-center gap-1 text-sm font-medium text-brand-text hover:underline">
        <ArrowLeft size={15} aria-hidden="true" /> Orders &amp; payments
      </Link>
      <h1 className="mt-3 text-3xl font-semibold text-ink">Checkout</h1>

      {loading && <div className="mt-6 h-72 animate-pulse rounded-2xl bg-line" aria-busy="true" />}

      {!loading && result.error && (
        <div role="alert" className="mt-6 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">{result.error}</div>
      )}

      {!loading && order && (
        <>
          {result.testMode && <TestModeNotice className="mt-5" />}

          <section className="mt-5 rounded-2xl border border-line bg-surface p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                  <Receipt size={19} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">{order.itemTitle}</p>
                  <p className="text-xs text-ink-muted">Order created {fmtDateTime(order.createdAt)}</p>
                </div>
              </div>
              <Badge tone={orderStatusTone[order.status]}>{orderStatusLabels[order.status]}</Badge>
            </div>

            <dl className="mt-5 divide-y divide-line border-t border-line text-sm">
              <Row label="Service" value={formatMoney(order.baseAmount, order.currency)} />
              {order.surchargeAmount > 0 && <Row label="Urgent handling" value={formatMoney(order.surchargeAmount, order.currency)} />}
              <Row label="Total" value={formatMoney(order.amount, order.currency)} strong />
            </dl>

            {message.text && (
              <p
                role={message.tone === "error" ? "alert" : "status"}
                className={`mt-5 flex items-start gap-2 rounded-lg px-3 py-2 text-sm ${
                  message.tone === "error" ? "bg-danger-bg text-danger-text" : "bg-brand-soft text-brand-text"
                }`}
              >
                {message.tone === "error" ? <CircleX size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> : <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />}
                {message.text}
              </p>
            )}

            {payable && result.testMode && (
              <div className="mt-6 space-y-2">
                <button
                  type="button"
                  onClick={() => simulate("success")}
                  disabled={Boolean(paying)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
                >
                  {paying === "success" && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                  Simulate successful payment · {formatMoney(order.amount, order.currency)}
                </button>
                <button
                  type="button"
                  onClick={() => simulate("fail")}
                  disabled={Boolean(paying)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-line disabled:opacity-60"
                >
                  {paying === "fail" && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                  Simulate failed payment
                </button>
              </div>
            )}

            {payable && !result.testMode && (
              <p className="mt-6 rounded-lg bg-page px-3 py-2 text-sm text-ink-muted">Online payment is not available yet.</p>
            )}

            {order.status === "paid" && (
              <p className="mt-5 text-xs text-ink-muted">
                Paid {order.paidAt && fmtDateTime(order.paidAt)} · Reference <span className="font-mono">{order.paymentRef}</span>
              </p>
            )}
            {order.status === "refunded" && (
              <p className="mt-5 text-xs text-ink-muted">
                Refunded {order.refundedAt && fmtDateTime(order.refundedAt)}{order.refundReason && ` · ${order.refundReason}`}
              </p>
            )}
          </section>

          <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm">
            <Link to="/document-studio?tab=requests" className="font-semibold text-brand-text hover:underline">Go to my requests</Link>
            <span className="text-ink-muted" aria-hidden="true">·</span>
            <Link to="/orders" className="font-semibold text-brand-text hover:underline">All orders</Link>
          </div>
        </>
      )}
    </div>
  );
}
