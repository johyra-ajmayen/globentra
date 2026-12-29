import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, CreditCard, Download } from "lucide-react";
import { api } from "../lib/api";
import { formatMoney, methodName } from "../lib/money";
import { useSiteInfo } from "../lib/siteInfo";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import Logo from "../components/Logo";

// A payment receipt for one PAID (or refunded) order: the student's own orders only (the server
// checks). "Download PDF" opens the browser's print window, where "Save as PDF" is the choice:
// unlike PDF libraries, the browser writes Bangla text correctly. When printing, only the
// receipt is printed (the site's menu and footer are hidden with print: classes).
// An order that is waiting for payment shows the same page as an INVOICE (its own number, the
// amount due and a "Pay now" button), so a customer can print it or send it to whoever pays.

const receiptNumber = (orderId) => `GLB-${String(orderId).slice(-8).toUpperCase()}`;
const invoiceNumber = (orderId) => `INV-${String(orderId).slice(-8).toUpperCase()}`;

export default function ReceiptPage() {
  const { orderId } = useParams();
  const { t, date } = useLanguage();
  const user = useAuth()?.user;
  const { info } = useSiteInfo();
  const [result, setResult] = useState({ forId: null, order: null, testMode: false, error: "" });

  useEffect(() => {
    let ignore = false;
    api(`/orders/${orderId}`)
      .then((data) => { if (!ignore) setResult({ forId: orderId, order: data.order, testMode: data.testMode, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ forId: orderId, order: null, testMode: false, error: err.message }); });
    return () => { ignore = true; };
  }, [orderId]);

  const loading = result.forId !== orderId;
  const order = result.order;
  const isInvoice = order?.status === "pending";
  const hasReceipt = (order && ["paid", "refunded"].includes(order.status) && order.paidAt) || isInvoice;

  return (
    <div className="mx-auto max-w-3xl px-6 py-10 print:max-w-none print:p-0">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link to="/orders" className="inline-flex items-center gap-1 text-sm font-medium text-brand-text hover:underline">
          <ArrowLeft size={15} aria-hidden="true" /> {t("orders.eyebrow")}
        </Link>
        {hasReceipt && (
          <div className="flex flex-wrap gap-2">
          {isInvoice && (
            <Link to={`/checkout/${order._id}`} className="inline-flex items-center gap-2 rounded-xl border border-brand-text px-4 py-2 text-sm font-semibold text-brand-text hover:bg-brand-soft">
              <CreditCard size={15} aria-hidden="true" /> {t("invoice.payNow")}
            </Link>
          )}
          <button type="button" onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">
            <Download size={15} aria-hidden="true" /> {t("receipt.download")}
          </button>
          </div>
        )}
      </div>

      {loading && <div className="h-96 animate-pulse rounded-2xl bg-line" aria-busy="true" />}
      {!loading && result.error && <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">{result.error}</p>}
      {!loading && order && !hasReceipt && (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="font-medium text-ink">{t("receipt.notYet")}</p>
          <Link to={`/checkout/${order._id}`} className="mt-3 inline-block text-sm font-semibold text-brand-text hover:underline">{t("receipt.openOrder")}</Link>
        </div>
      )}

      {!loading && hasReceipt && (
        <article aria-labelledby="receipt-title" className="rounded-2xl border border-line bg-surface p-8 text-ink print:rounded-none print:border-0 print:p-0 print:text-black">
          <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
            <div className="font-display text-2xl font-semibold text-brand-text"><Logo /></div>
            <div className="text-right">
              <h1 id="receipt-title" className="font-sans text-xl font-semibold">{t(isInvoice ? "invoice.title" : "receipt.title")}</h1>
              <p className="mt-1 text-sm text-ink-muted">{isInvoice ? t("invoice.number", { number: invoiceNumber(order._id) }) : t("receipt.number", { number: receiptNumber(order._id) })}</p>
              <p className="text-sm text-ink-muted">{t(isInvoice ? "invoice.date" : "receipt.date", { date: date(isInvoice ? order.createdAt : order.paidAt) })}</p>
            </div>
          </header>

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wide text-ink-muted">{t("receipt.from")}</h2>
              <p className="mt-1.5 text-sm font-semibold">{info?.operatorName || "GLOBENTRA"}</p>
              {info?.address && <p className="whitespace-pre-line text-sm text-ink-muted">{info.address}</p>}
              {info?.email && <p className="text-sm text-ink-muted">{info.email}</p>}
              {info?.phone && <p className="text-sm text-ink-muted">{info.phone}</p>}
              {info?.tradeLicense && <p className="text-sm text-ink-muted">{t("contact.license", { number: info.tradeLicense })}</p>}
            </div>
            <div>
              <h2 className="font-sans text-xs font-semibold uppercase tracking-wide text-ink-muted">{t("receipt.to")}</h2>
              <p className="mt-1.5 text-sm font-semibold">{user?.fullName}</p>
              <p className="text-sm text-ink-muted">{user?.email}</p>
            </div>
          </div>

          <table className="mt-8 w-full text-sm">
            <caption className="sr-only">{t("receipt.items")}</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-muted">
                <th scope="col" className="py-2 font-semibold">{t("receipt.item")}</th>
                <th scope="col" className="py-2 text-right font-semibold">{t("receipt.amount")}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-line">
                <td className="py-3">{order.itemTitle}</td>
                <td className="py-3 text-right tabular-nums">{formatMoney(order.baseAmount ?? order.amount, order.currency)}</td>
              </tr>
              {order.surchargeAmount > 0 && (
                <tr className="border-b border-line">
                  <td className="py-3">{t("checkout.urgent")}</td>
                  <td className="py-3 text-right tabular-nums">{formatMoney(order.surchargeAmount, order.currency)}</td>
                </tr>
              )}
              {order.discountAmount > 0 && (
                <tr className="border-b border-line">
                  <td className="py-3">{t("offers.applied", { title: order.offerTitle, percent: order.offerPercent })}</td>
                  <td className="py-3 text-right tabular-nums">− {formatMoney(order.discountAmount, order.currency)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="pt-4 text-left font-semibold">{t(isInvoice ? "invoice.due" : "receipt.total")}</th>
                <td className="pt-4 text-right text-lg font-semibold tabular-nums">{formatMoney(order.amount, order.currency)}</td>
              </tr>
            </tfoot>
          </table>

          <dl className="mt-8 grid gap-x-6 gap-y-2 rounded-xl bg-page p-4 text-sm sm:grid-cols-2 print:bg-transparent print:p-0">
            <div><dt className="text-ink-muted">{t("receipt.status")}</dt><dd className="font-medium">{isInvoice ? t("invoice.unpaid") : order.status === "refunded" ? t("receipt.refunded", { date: date(order.refundedAt) }) : t("receipt.paid")}</dd></div>
            {!isInvoice && <div><dt className="text-ink-muted">{t("receipt.reference")}</dt><dd className="break-all font-mono">{order.paymentRef || "—"}</dd></div>}
            {order.paymentMethod && <div><dt className="text-ink-muted">{t("receipt.method")}</dt><dd className="font-medium">{methodName(t, order.paymentMethod)}</dd></div>}
            {order.paymentAccount && <div><dt className="text-ink-muted">{t("receipt.paidFrom")}</dt><dd className="font-medium">{order.paymentAccount}</dd></div>}
            <div><dt className="text-ink-muted">{t("receipt.orderDate")}</dt><dd className="font-medium">{date(order.createdAt)}</dd></div>
          </dl>

          <p className="mt-8 text-xs leading-5 text-ink-muted">{t(isInvoice ? "invoice.footer" : "receipt.footer")}</p>
        </article>
      )}
    </div>
  );
}
