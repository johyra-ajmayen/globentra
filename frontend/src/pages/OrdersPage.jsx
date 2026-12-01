import { useEffect, useState } from "react";
import { Link } from "react-router";
import { CreditCard, Receipt } from "lucide-react";
import { api } from "../lib/api";
import Badge from "../components/Badge";
import TestModeNotice from "../components/TestModeNotice";
import { formatMoney, orderStatusLabels, orderStatusTone, PAYABLE_ORDER_STATUSES } from "../lib/money";

const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// "Orders & Payments": the logged-in user's own orders.
export default function OrdersPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, orders: [], testMode: true, error: "" });
  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/orders")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, orders: data.orders, testMode: data.testMode, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, orders: [], testMode: true, error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  const toPay = result.orders.filter((o) => PAYABLE_ORDER_STATUSES.includes(o.status));

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">Orders &amp; payments</p>
      <h1 className="mt-1 text-3xl font-semibold text-ink md:text-4xl">Your orders</h1>
      <p className="mt-2 text-sm text-ink-muted">Payments for Document Studio services. Free services do not appear here.</p>

      {result.testMode && <TestModeNotice className="mt-5" />}

      {loading && (
        <ul className="mt-6 space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => <li key={i} className="h-20 animate-pulse rounded-2xl bg-line" />)}
        </ul>
      )}

      {!loading && result.error && (
        <div role="alert" className="mt-6 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
        </div>
      )}

      {!loading && !result.error && result.orders.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <CreditCard size={28} className="mx-auto text-brand-text" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-ink">No orders yet</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-muted">
            When you request a paid document service, its order and receipt appear here.
          </p>
          <Link to="/document-studio" className="mt-5 inline-block rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
            Open Document Studio
          </Link>
        </div>
      )}

      {!loading && !result.error && result.orders.length > 0 && (
        <>
          {toPay.length > 0 && (
            <p role="status" className="mt-6 rounded-xl border border-warm bg-warm/30 px-4 py-3 text-sm text-ink">
              {toPay.length === 1 ? "1 order is" : `${toPay.length} orders are`} waiting for payment. Our team starts once it is paid.
            </p>
          )}
          <ul className="mt-6 space-y-3">
            {result.orders.map((order) => {
              const payable = PAYABLE_ORDER_STATUSES.includes(order.status);
              return (
                <li key={order._id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-surface p-5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                    <Receipt size={18} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{order.itemTitle}</p>
                    <p className="text-xs text-ink-muted">
                      {fmtDate(order.createdAt)}
                      {order.paymentRef && <> · Ref <span className="font-mono">{order.paymentRef}</span></>}
                      {!order.documentRequest && " · request removed"}
                      {order.status === "refunded" && order.refundReason && ` · ${order.refundReason}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-semibold tabular-nums text-ink">{formatMoney(order.amount, order.currency)}</span>
                    <Badge tone={orderStatusTone[order.status]}>{orderStatusLabels[order.status]}</Badge>
                    {payable ? (
                      <Link to={`/checkout/${order._id}`} className="rounded-lg bg-brand px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-brand-hover">
                        Pay now
                      </Link>
                    ) : (
                      <Link to={`/checkout/${order._id}`} className="text-sm font-medium text-brand-text hover:underline">
                        Receipt
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
