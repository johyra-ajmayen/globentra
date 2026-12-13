import { useEffect, useState } from "react";
import { Link } from "react-router";
import { CreditCard, Receipt } from "lucide-react";
import { api } from "../lib/api";
import Badge from "../components/Badge";
import { formatMoney, orderStatusTone, PAYABLE_ORDER_STATUSES } from "../lib/money";
import { useLanguage } from "../context/LanguageContext";

// "Orders & Payments": the logged-in user's own orders.
export default function OrdersPage() {
  const { t, n, date } = useLanguage();
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, orders: [], testMode: true, error: "" });
  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/orders")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, orders: data.orders, testMode: data.testMode, checkout: data.checkout, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, orders: [], testMode: true, error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  const toPay = result.orders.filter((o) => PAYABLE_ORDER_STATUSES.includes(o.status));

  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("orders.eyebrow")}</p>
      <h1 className="mt-1 text-3xl font-semibold text-ink md:text-4xl">{t("orders.heading")}</h1>
      <p className="mt-2 text-sm text-ink-muted">{t("orders.intro")}</p>


      {loading && (
        <ul className="mt-6 space-y-3" aria-busy="true">
          {Array.from({ length: 3 }).map((_, i) => <li key={i} className="h-20 animate-pulse rounded-2xl bg-line" />)}
        </ul>
      )}

      {!loading && result.error && (
        <div role="alert" className="mt-6 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}

      {!loading && !result.error && result.orders.length === 0 && (
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <CreditCard size={28} className="mx-auto text-brand-text" aria-hidden="true" />
          <h2 className="mt-3 text-base font-semibold text-ink">{t("orders.emptyTitle")}</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-muted">
            {t("orders.emptyText")}
          </p>
          <Link to="/document-studio" className="mt-5 inline-block rounded-full bg-brand px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
            {t("dash.openStudio")}
          </Link>
        </div>
      )}

      {!loading && !result.error && result.orders.length > 0 && (
        <>
          {toPay.length > 0 && (
            <p role="status" className="mt-6 rounded-xl border border-warm bg-warm/30 px-4 py-3 text-sm text-ink">
              {toPay.length === 1 ? t("orders.toPayOne") : t("orders.toPayMany", { count: n(toPay.length) })}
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
                      {date(order.createdAt)}
                      {order.paymentRef && <> · {t("orders.ref")} <span className="font-mono">{order.paymentRef}</span></>}
                      {!order.documentRequest && t("orders.requestRemoved")}
                      {order.status === "refunded" && order.refundReason && ` · ${order.refundReason}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-right">
                      <span className="block text-sm font-semibold tabular-nums text-ink">{formatMoney(order.amount, order.currency)}</span>
                      {order.discountAmount > 0 && (
                        <span className="block text-xs font-medium text-brand-text">{t("orders.saved", { amount: formatMoney(order.discountAmount, order.currency) })}</span>
                      )}
                    </span>
                    <Badge tone={orderStatusTone[order.status]}>{t(`orderStatus.${order.status}`)}</Badge>
                    {payable ? (
                      <Link to={`/checkout/${order._id}`} className="rounded-lg bg-brand px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-brand-hover">
                        {t("dash.payNow")}
                      </Link>
                    ) : (
                      // Paid (or later refunded) orders have a printable receipt; others show their details.
                      <Link to={order.paidAt ? `/orders/${order._id}/receipt` : `/checkout/${order._id}`} className="text-sm font-medium text-brand-text hover:underline">
                        {order.paidAt ? t("orders.receipt") : t("orders.details")}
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
