// Cost planner (Phase 5): the sums behind "How much will it cost?". Everything is worked out in
// taka with the approximate rates from the backend (utils/currency.js); amounts in a currency
// without a rate cannot be converted and are listed in `unknownCurrencies` instead of guessed.
//
// A plan: { currency, tuitionPerYear, livingPerYear, years,
//           scholarship: { type: none|partial|tuition|full, coversPerYear },
//           oneTimeCosts: [{ label, amount, currency, proofOfFunds }] }
//
// - Each year: tuition + living, less the scholarship (never below 0).
// - Paid once: one-time costs that are spent (visa fee, flight...).
// - Money to show: "proof of funds" items (e.g. a blocked account). It is the student's own money
//   that later pays for living costs, so it is NOT added to the totals again.
// - First year: paid once + one year (or the whole course, if shorter).
// - Whole course: paid once + each year x years.

export const SCHOLARSHIP_TYPES = ["none", "partial", "tuition", "full"];
export const MAX_COMPARE = 3;

// A suggested course length when the listing does not say (the student can change it).
export const YEARS_FOR_DEGREE = { bachelor: 4, master: 2, phd: 3, diploma: 1 };

const num = (v) => {
  const x = Number(v);
  return Number.isFinite(x) && x > 0 ? x : 0;
};

export function costPerYear(plan) {
  const tuition = num(plan.tuitionPerYear);
  const living = num(plan.livingPerYear);
  const type = plan.scholarship?.type || "none";
  if (type === "full") return 0;
  if (type === "tuition") return living;
  if (type === "partial") return Math.max(0, tuition + living - num(plan.scholarship?.coversPerYear));
  return tuition + living;
}

export function planTotals(plan, rates = {}) {
  const unknown = new Set();
  const toBdt = (amount, currency) => {
    const code = String(currency || "").toUpperCase();
    const rate = rates[code];
    if (!num(amount)) return 0;
    if (!rate) { unknown.add(code || "?"); return 0; }
    return Math.round(num(amount) * rate);
  };
  const years = Math.min(8, Math.max(0.5, Number(plan.years) || 1));
  const perYear = toBdt(costPerYear(plan), plan.currency);
  const costs = plan.oneTimeCosts || [];
  const once = costs.filter((c) => !c.proofOfFunds).reduce((sum, c) => sum + toBdt(c.amount, c.currency), 0);
  const proof = costs.filter((c) => c.proofOfFunds).reduce((sum, c) => sum + toBdt(c.amount, c.currency), 0);
  return {
    perYear,
    once,
    proof,
    firstYear: once + Math.round(perYear * Math.min(1, years)),
    total: once + Math.round(perYear * years),
    years,
    unknownCurrencies: [...unknown],
  };
}

// A plan from a country's published figures. Tuition: the HIGHER end of the range, so a student is
// not caught short (they can lower it).
export function planFromCountry(guide, lang = "en") {
  return {
    country: guide.country,
    currency: guide.costCurrency || "BDT",
    tuitionPerYear: guide.tuitionTo ?? guide.tuitionFrom ?? 0,
    livingPerYear: guide.livingPerYear ?? 0,
    oneTimeCosts: (guide.oneTimeCosts || []).map((c) => ({
      label: (lang === "bn" && c.labelBn) || c.labelEn,
      amount: c.amount,
      currency: c.currency,
      proofOfFunds: Boolean(c.proofOfFunds),
    })),
  };
}

// A plan from a listing, filled in with its country's figures where the listing has none.
export function planFromListing(o, guide, lang = "en") {
  const base = guide ? planFromCountry(guide, lang) : { country: o.country, currency: "BDT", tuitionPerYear: 0, livingPerYear: 0, oneTimeCosts: [] };
  const ownCurrency = o.costCurrency && (o.tuitionPerYear != null || o.livingCostPerYear != null);
  const degree = (o.degreeLevels || []).find((d) => YEARS_FOR_DEGREE[d]);
  return {
    ...base,
    opportunity: o._id,
    opportunityTitle: o.title,
    ...(ownCurrency ? {
      currency: o.costCurrency,
      tuitionPerYear: o.tuitionPerYear ?? 0,
      // The country's living figure only when it is in the same currency.
      livingPerYear: o.livingCostPerYear ?? (guide && guide.costCurrency === o.costCurrency ? guide.livingPerYear ?? 0 : 0),
    } : {}),
    years: degree ? YEARS_FOR_DEGREE[degree] : 2,
    scholarship: { type: o.fundingType === "fully-funded" ? "full" : o.fundingType === "partially-funded" ? "partial" : "none", coversPerYear: 0 },
  };
}
