// Cost planner sums (Phase 5): years, scholarships, mixed currencies, proof of funds.
import { describe, it, expect } from "vitest";
import { costPerYear, planTotals, planFromCountry, planFromListing } from "./costPlanner";

const rates = { BDT: 1, EUR: 140, GBP: 163 };
const base = {
  currency: "EUR", tuitionPerYear: 1000, livingPerYear: 11000, years: 2, scholarship: { type: "none" },
  oneTimeCosts: [
    { label: "Visa fee", amount: 75, currency: "EUR" },
    { label: "Flight", amount: 90000, currency: "BDT" },
    { label: "Blocked account", amount: 11904, currency: "EUR", proofOfFunds: true },
  ],
};

describe("cost planner sums", () => {
  it("adds tuition and living each year, one-time costs once, in taka", () => {
    const totals = planTotals(base, rates);
    expect(totals.perYear).toBe(12000 * 140);                   // 1,680,000
    expect(totals.once).toBe(75 * 140 + 90000);                  // 100,500
    expect(totals.firstYear).toBe(100500 + 1680000);
    expect(totals.total).toBe(100500 + 2 * 1680000);
    expect(totals.unknownCurrencies).toEqual([]);
  });

  it("money to show for the visa is reported but not added to the totals again", () => {
    const totals = planTotals(base, rates);
    expect(totals.proof).toBe(11904 * 140);
    const without = planTotals({ ...base, oneTimeCosts: base.oneTimeCosts.slice(0, 2) }, rates);
    expect(totals.total).toBe(without.total);
  });

  it("scholarships: tuition only, fully funded, and a set amount (never below zero)", () => {
    expect(costPerYear({ ...base, scholarship: { type: "tuition" } })).toBe(11000);
    expect(costPerYear({ ...base, scholarship: { type: "full" } })).toBe(0);
    expect(costPerYear({ ...base, scholarship: { type: "partial", coversPerYear: 5000 } })).toBe(7000);
    expect(costPerYear({ ...base, scholarship: { type: "partial", coversPerYear: 99999 } })).toBe(0);
    // Fully funded still leaves the one-time costs.
    expect(planTotals({ ...base, scholarship: { type: "full" } }, rates).total).toBe(100500);
  });

  it("half years, a course shorter than a year, and empty boxes", () => {
    expect(planTotals({ ...base, years: 1.5 }, rates).total).toBe(100500 + 1.5 * 1680000);
    const short = planTotals({ ...base, years: 0.5 }, rates);
    expect(short.firstYear).toBe(short.total);
    expect(planTotals({ ...base, tuitionPerYear: "", livingPerYear: "", oneTimeCosts: [{ label: "x", amount: "", currency: "EUR" }] }, rates).total).toBe(0);
  });

  it("a currency without a rate is left out and named, never guessed", () => {
    const totals = planTotals({ ...base, oneTimeCosts: [{ label: "Fee", amount: 100, currency: "CHF" }] }, rates);
    expect(totals.once).toBe(0);
    expect(totals.unknownCurrencies).toEqual(["CHF"]);
  });

  it("fills in from a country (higher tuition figure, Bangla names) and from a listing", () => {
    const guide = {
      country: "Germany", costCurrency: "EUR", tuitionFrom: 0, tuitionTo: 3000, livingPerYear: 11904,
      oneTimeCosts: [{ labelEn: "Visa fee", labelBn: "ভিসা ফি", amount: 75, currency: "EUR", proofOfFunds: false }],
    };
    expect(planFromCountry(guide, "bn")).toMatchObject({ currency: "EUR", tuitionPerYear: 3000, livingPerYear: 11904, oneTimeCosts: [{ label: "ভিসা ফি", amount: 75 }] });

    const listing = { _id: "o1", title: "TU Munich MSc", country: "Germany", costCurrency: "EUR", tuitionPerYear: 0, livingCostPerYear: null, degreeLevels: ["master"], fundingType: "self-funded" };
    expect(planFromListing(listing, guide)).toMatchObject({
      opportunity: "o1", opportunityTitle: "TU Munich MSc", currency: "EUR", tuitionPerYear: 0, livingPerYear: 11904, years: 2,
      scholarship: { type: "none" }, oneTimeCosts: [{ label: "Visa fee" }],
    });
    expect(planFromListing({ ...listing, fundingType: "fully-funded", degreeLevels: ["bachelor"] }, guide)).toMatchObject({ years: 4, scholarship: { type: "full" } });
    // No figures on the listing: the country's are used.
    expect(planFromListing({ ...listing, costCurrency: "", tuitionPerYear: null }, guide)).toMatchObject({ tuitionPerYear: 3000, currency: "EUR" });
  });
});
