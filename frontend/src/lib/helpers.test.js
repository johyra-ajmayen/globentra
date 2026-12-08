// Small formatting helpers used across the site.
import { describe, it, expect, vi, afterEach } from "vitest";
import { formatMoney, orderStatusLabels, PAYABLE_ORDER_STATUSES } from "./money";
import { timeAgo, iconFor } from "./notificationIcons";
import { deadlineInfo } from "./opportunityOptions";
import { Bell } from "lucide-react";

afterEach(() => vi.useRealTimers());

describe("formatMoney", () => {
  it("shows the currency code and thousands separators", () => {
    expect(formatMoney(1500, "BDT")).toBe("BDT 1,500");
    expect(formatMoney(0)).toBe("BDT 0");
    expect(formatMoney(25, "USD")).toBe("USD 25");
  });
  it("labels every order status, and only pending/failed orders can be paid", () => {
    for (const status of ["pending", "paid", "failed", "cancelled", "refunded"]) expect(orderStatusLabels[status]).toBeTruthy();
    expect(PAYABLE_ORDER_STATUSES).toEqual(["pending", "failed"]);
  });
});

describe("timeAgo", () => {
  it("speaks in friendly units", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T12:00:00Z"));
    expect(timeAgo("2026-12-02T11:59:40Z")).toBe("just now");
    expect(timeAgo("2026-12-02T11:45:00Z")).toBe("15 min ago");
    expect(timeAgo("2026-12-02T09:00:00Z")).toBe("3 h ago");
    expect(timeAgo("2026-11-30T12:00:00Z")).toBe("2 d ago");
    expect(timeAgo("2026-10-01T12:00:00Z")).toBe("1 Oct");
  });
  it("falls back to a bell icon for unknown types", () => {
    expect(iconFor("something-new")).toBe(Bell);
  });
});

describe("deadlineInfo", () => {
  it("counts a deadline as open until its exact closing moment (task 11)", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T15:00:00Z"));
    // 2 Dec, 23:59 in Berlin (22:59 UTC) is still open; 2 Dec, 14:00 UTC has passed.
    expect(deadlineInfo("2026-12-02T22:59:00Z").label).toBe("Last day to apply");
    expect(deadlineInfo("2026-12-02T14:00:00Z").label).toBe("Closed");
    expect(deadlineInfo("2026-12-12T22:59:00Z").label).toBe("11 days left");
    expect(deadlineInfo(null).label).toBe("No fixed deadline");
  });

  it("gives a hover text with the Bangladesh time and the provider's own wording", () => {
    const { title } = deadlineInfo("2027-03-31T21:59:00Z", undefined, "Europe/Berlin");
    expect(title).toContain("1 Apr 2027");
    expect(title).toContain("3:59");
    expect(title).toContain("Bangladesh time");
    expect(title).toContain("31 Mar 2027, 23:59 (Berlin)");
  });
});
