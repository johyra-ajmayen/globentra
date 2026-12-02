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
  it("counts a deadline as open until the end of its day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T15:00:00Z"));
    expect(deadlineInfo("2026-12-02T00:00:00Z").label).toBe("Last day to apply");
    expect(deadlineInfo("2026-12-01T00:00:00Z").label).toBe("Closed");
    expect(deadlineInfo("2026-12-12T00:00:00Z").label).toBe("11 days left");
    expect(deadlineInfo(null).label).toBe("No fixed deadline");
  });
});
