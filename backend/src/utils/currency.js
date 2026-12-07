// Rough conversion of a listing's yearly cost into Bangladeshi taka, ONLY to compare it with a
// student's budget (Phase 1). These are approximate rates (taka per one unit), checked in
// December 2026 (USD, AUD and CAD from Bangladesh Bank figures; the others estimated through the
// US dollar). Recommendations leave a listing out only when it costs clearly more than the
// budget (1.5x), so small rate changes do not matter.
// To update them without a code change, set BDT_RATES, e.g. "EUR=141,GBP=165".
const DEFAULT_RATES = { BDT: 1, USD: 123, EUR: 140, GBP: 163, AUD: 83, CAD: 89, JPY: 0.8, MYR: 28 };

export function bdtRates() {
  const rates = { ...DEFAULT_RATES };
  for (const pair of String(process.env.BDT_RATES || "").split(",")) {
    const [code, value] = pair.split("=").map((s) => s?.trim());
    const rate = Number(value);
    if (/^[A-Z]{3}$/.test(code || "") && Number.isFinite(rate) && rate > 0) rates[code] = rate;
  }
  return rates;
}

// The amount in taka, or null when the currency is unknown.
export function toBdt(amount, currency) {
  if (amount == null) return null;
  const rate = bdtRates()[String(currency || "").toUpperCase()];
  return rate ? Math.round(amount * rate) : null;
}
