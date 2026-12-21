// Formats a whole-unit amount, e.g. formatMoney(1500, "BDT") -> "BDT 1,500".
// The currency code (not a symbol) is used on purpose, so it reads clearly everywhere.
export function formatMoney(amount, currency = "BDT") {
  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(amount) || 0);
  return `${currency} ${number}`;
}

// Order statuses, matching backend/src/models/order.js. Labels always show, never colour alone.
export const orderStatusLabels = {
  pending: "Awaiting payment",
  paid: "Paid",
  failed: "Payment failed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const orderStatusTone = {
  pending: "warm",
  paid: "brand",
  failed: "danger",
  cancelled: "muted",
  refunded: "muted",
};

export const PAYABLE_ORDER_STATUSES = ["pending", "failed"];

// "mobile" -> "Mobile banking" (GLOBENTRA's own checkout). Other names, e.g. SSLCommerz's
// "BKASH-BKash", are shown as they are.
export function methodName(t, method) {
  if (!method) return "";
  const key = `pay.method.${method}`;
  const name = t(key);
  return name === key ? method : name;
}
