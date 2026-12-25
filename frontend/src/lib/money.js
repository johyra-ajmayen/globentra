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

// SSLCommerz names the way a customer paid like "BKASH-BKash" or "VISA-Dutch Bangla".
// Shown as "bKash" or "VISA (Dutch Bangla)". Older orders paid on the built-in checkout
// (until December 2026) say "mobile", "card" or "bank": those use the translated names.
const WALLETS = { BKASH: "bKash", NAGAD: "Nagad", DBBLMOBILEB: "Rocket", ROCKET: "Rocket", UPAY: "upay", TAP: "tap", OKWALLET: "OK Wallet" };
export function gatewayMethodName(method) {
  const [brand, ...rest] = String(method || "").split("-");
  const issuer = rest.join("-").trim();
  const wallet = WALLETS[brand.trim().toUpperCase()];
  if (wallet) return wallet;
  return issuer ? `${brand.trim()} (${issuer})` : String(method || "");
}
export function methodName(t, method) {
  if (!method) return "";
  const key = `pay.method.${method}`;
  const name = t(key);
  return name === key ? gatewayMethodName(method) : name;
}
