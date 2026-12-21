// The payment receipt and refund confirmation sent by email (in the customer's language).
// The same receipt is on the website at /orders/:id/receipt (frontend ReceiptPage).
import { formatNumber } from "./messages.js";

// Same number as the receipt page shows.
export const receiptNumber = (orderId) => `GLB-${String(orderId).slice(-8).toUpperCase()}`;

const money = (amount, currency, lang) => `${currency} ${formatNumber(Math.round(Number(amount) || 0), lang)}`;

// "21 Dec 2026, 8:36 pm" in Bangladesh time.
const dhakaTime = (date, lang) =>
  new Date(date).toLocaleString(lang === "bn" ? "bn-BD" : "en-GB", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka",
  });

// "mobile" -> "Mobile banking"; anything else (e.g. SSLCommerz's "BKASH-BKash") is shown as it is.
export const methodName = (t, method) => {
  if (!method) return "";
  const key = `pay.method.${method}`;
  const name = t(key);
  return name === key ? method : name;
};

// Returns (t, lang) => the email body, for notify()'s emailMessage.
export function receiptEmailText(order) {
  return (t, lang) => {
    const line = (label, value) => `${label}: ${value}`;
    const rows = [
      line(t("receipt.email.number"), receiptNumber(order._id)),
      line(t("receipt.email.date"), dhakaTime(order.paidAt || new Date(), lang)),
      line(t("receipt.email.item"), order.itemTitle),
      line(t("receipt.email.price"), money(order.baseAmount, order.currency, lang)),
    ];
    if (order.surchargeAmount > 0) rows.push(line(t("receipt.email.urgent"), money(order.surchargeAmount, order.currency, lang)));
    if (order.discountAmount > 0) rows.push(line(t("receipt.email.discount", { title: order.offerTitle }), `- ${money(order.discountAmount, order.currency, lang)}`));
    rows.push(line(t("receipt.email.total"), money(order.amount, order.currency, lang)));
    if (order.paymentMethod) rows.push(line(t("receipt.email.method"), methodName(t, order.paymentMethod)));
    if (order.paymentAccount) rows.push(line(t("receipt.email.account"), order.paymentAccount));
    if (order.paymentRef) rows.push(line(t("receipt.email.reference"), order.paymentRef));
    return `${t("receipt.email.intro")}\n\n${rows.join("\n")}\n\n${t("receipt.email.next")}`;
  };
}

// Returns (t, lang) => the refund confirmation email body.
export function refundEmailText(order) {
  return (t, lang) => {
    const rows = [
      `${t("receipt.email.number")}: ${receiptNumber(order._id)}`,
      `${t("receipt.email.item")}: ${order.itemTitle}`,
      `${t("refund.email.amount")}: ${money(order.amount, order.currency, lang)}`,
      `${t("refund.email.date")}: ${dhakaTime(order.refundedAt || new Date(), lang)}`,
    ];
    if (order.paymentMethod) rows.push(`${t("refund.email.to")}: ${methodName(t, order.paymentMethod)}`);
    if (order.refundReason) rows.push(`${t("refund.email.reason")}: ${order.refundReason}`);
    return `${t("refund.email.intro")}\n\n${rows.join("\n")}\n\n${t("refund.email.next")}`;
  };
}
