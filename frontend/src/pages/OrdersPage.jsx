import { useEffect, useState } from "react";
import { Link } from "react-router";
import { AlertCircle, CheckCircle2, CreditCard, FileText, Plus, Receipt, ShoppingBag } from "lucide-react";
import { api } from "../lib/api";
import Badge from "../components/Badge";
import { formatMoney, orderStatusTone, PAYABLE_ORDER_STATUSES } from "../lib/money";
import { useLanguage } from "../context/LanguageContext";

// "Payments & receipts": the logged-in user's own orders (shown to them as payments).
// A banner with counts (all, to pay, paid), a clear "waiting for payment" note, the orders
// (those to pay are marked), and a first-visit explanation in three steps.

function CountTile({ label, value, icon: Icon }) {
  return (
    <div className="flex min-w-0 flex-col items-start gap-1.5 rounded-2xl bg-white/15 px-3 py-3 sm:flex-row sm:items-center sm:gap-3 sm:px-4">
      <Icon size={18} aria-hidden="true" className="shrink-0 text-white/90" />
      <span>
        <span className="block text-xl font-bold tabular-nums leading-tight">{value}</span>
        <span className="block text-xs font-medium text-white/85">{label}</span>
      </span>
    </div>
  );
}

export default function OrdersPage() {
  const { t, n, date } = useLanguage();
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
  const paid = result.orders.filter((o) => o.paidAt && o.status === "paid");
  const showCounts = !loading && !result.error && result.orders.length > 0;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#5B3E96] p-6 text-white shadow-lg shadow-brand/20 sm:p-8">
        <div aria-hidden="true" className="absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
        <div aria-hidden="true" className="absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/5" />
        <div className="relative">
          <p className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-widest text-white/80">
            <CreditCard size={15} aria-hidden="true" /> {t("orders.eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t("orders.heading")}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85">{t("orders.intro")}</p>
          {showCounts && (
            <div className="mt-5 grid grid-cols-3 gap-2">
              <CountTile icon={ShoppingBag} value={n(result.orders.length)} label={t("orders.tileAll")} />
              <CountTile icon={AlertCircle} value={n(toPay.length)} label={t("orders.tileToPay")} />
              <CountTile icon={CheckCircle2} value={n(paid.length)} label={t("orders.tilePaid")} />
            </div>
          )}
        </div>
      </section>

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
        <div className="animate-fade-in mt-6 rounded-2xl border border-line bg-surface p-6 text-center sm:p-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
            <Receipt size={26} aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-xl font-semibold text-ink">{t("orders.emptyTitle")}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">{t("orders.emptyText")}</p>
          <ol className="mx-auto mt-6 grid max-w-3xl grid-cols-1 gap-3 text-left sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <li key={i} className="flex items-start gap-3 rounded-xl bg-page p-3 text-sm text-ink">
                <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{n(i)}</span>
                {t(`orders.step${i}`)}
              </li>
            ))}
          </ol>
          <Link to="/document-studio" className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover">
            <FileText size={16} aria-hidden="true" /> {t("dash.openStudio")}
          </Link>
        </div>
      )}

      {!loading && !result.error && result.orders.length > 0 && (
        <>
          {toPay.length > 0 && (
            <p role="status" className="mt-6 flex items-start gap-2.5 rounded-xl border border-warm bg-warm/30 px-4 py-3 text-sm text-ink">
              <AlertCircle size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
              {toPay.length === 1 ? t("orders.toPayOne") : t("orders.toPayMany", { count: n(toPay.length) })}
            </p>
          )}
          <ul className="animate-fade-in mt-6 space-y-3">
            {result.orders.map((order) => {
              const payable = PAYABLE_ORDER_STATUSES.includes(order.status);
              return (
                <li key={order._id} className={`flex flex-wrap items-center gap-4 rounded-2xl border border-line border-l-4 bg-surface p-5 shadow-sm ${payable ? "border-l-warm" : order.status === "paid" ? "border-l-brand" : "border-l-line"}`}>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                    <Receipt size={20} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="text-sm font-semibold text-ink">{order.itemTitle}</p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {date(order.createdAt)}
                      {order.paymentRef && <> · {t("orders.ref")} <span className="font-mono">{order.paymentRef}</span></>}
                      {!order.documentRequest && !order.enquiry && t("orders.requestRemoved")}
                      {order.status === "refunded" && order.refundReason && ` · ${order.refundReason}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-right">
                      <span className="block text-base font-semibold tabular-nums text-ink">{formatMoney(order.amount, order.currency)}</span>
                      {order.discountAmount > 0 && (
                        <span className="block text-xs font-medium text-brand-text">{t("orders.saved", { amount: formatMoney(order.discountAmount, order.currency) })}</span>
                      )}
                    </span>
                    <Badge tone={orderStatusTone[order.status]}>{t(`orderStatus.${order.status}`)}</Badge>
                    {order.status === "paid" && order.refundRequest?.status === "requested" && <Badge tone="warm">{t("refundReq.badge")}</Badge>}
                    {payable ? (
                      <Link to={`/checkout/${order._id}`} className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">
                        {t("dash.payNow")}
                      </Link>
                    ) : (
                      // Paid (or later refunded) orders have a printable receipt; others show their details.
                      <Link to={order.paidAt ? `/orders/${order._id}/receipt` : `/checkout/${order._id}`} className="rounded-full border border-line px-4 py-2 text-sm font-semibold text-brand-text hover:bg-brand-soft">
                        {order.paidAt ? t("orders.receipt") : t("orders.details")}
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <Link to="/document-studio" className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-text hover:underline">
            <Plus size={15} aria-hidden="true" /> {t("orders.newService")}
          </Link>
        </>
      )}
    </div>
  );
}
