import { describe, expect, it } from "vitest";
import { bestOffer, daysLeft, discountFor } from "./offers";

describe("offers", () => {
  const offers = [
    { title: "A", percentOff: 10, services: ["make", "check"] },
    { title: "B", percentOff: 25, services: ["make"] },
  ];
  it("picks the biggest offer for the service", () => {
    expect(bestOffer(offers, "make").title).toBe("B");
    expect(bestOffer(offers, "check").title).toBe("A");
    expect(bestOffer(offers, "correction")).toBeNull();
  });
  it("rounds the discount up, like the server", () => {
    expect(discountFor(1999, { percentOff: 15 })).toBe(300);
    expect(discountFor(4000, { percentOff: 25 })).toBe(1000);
    expect(discountFor(1, { percentOff: 50 })).toBe(0);
    expect(discountFor(1000, null)).toBe(0);
  });
  it("counts whole days left", () => {
    const now = Date.UTC(2026, 11, 13, 12);
    expect(daysLeft(new Date(now + 3.5 * 86400000), now)).toBe(3);
    expect(daysLeft(new Date(now + 3600000), now)).toBe(0);
  });
});
