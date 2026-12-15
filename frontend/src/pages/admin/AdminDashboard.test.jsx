// Admin dashboard: the "Services & engagement" numbers come straight from /admin/stats.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import { AuthProvider } from "../../context/AuthContext";
import AdminDashboard from "./AdminDashboard";
import { fakeBackend, renderWithRouter } from "../../test/utils";

const admin = { id: "a1", fullName: "Rahim Admin", email: "admin@test.local", role: "admin", emailVerified: true, twoFactorEnabled: true };
const baseStats = {
  totalUsers: 5, applicants: 4, admins: 1, inactive: 0, newThisWeek: 2,
  opportunities: { total: 3, published: 2, draft: 1, archived: 0, scholarships: 2 },
  byType: [], recentOpportunities: [], closingSoon: [],
  documents: { templatesTotal: 2, templatesActive: 2, requestsTotal: 4, requestsPending: 1, requestsInReview: 1 },
  verifiedApplicants: 3,
  business: {
    testMode: true,
    revenue: [{ currency: "BDT", amount: 4500 }, { currency: "USD", amount: 20 }],
    revenueLast30Days: [{ currency: "BDT", amount: 1500 }],
    orders: { pending: 2, paid: 3, failed: 0, cancelled: 0, refunded: 1 },
  },
  reviews: { pending: 1, "in-review": 1, "needs-info": 1, completed: 1, completedLast90Days: 1, avgDaysToComplete: 2.5 },
  applications: { total: 6, inProgress: 2, awaitingDecision: 2, offers: 1, byStatus: {} },
};

function renderDashboard(stats) {
  localStorage.setItem("globentra_token", "saved");
  fakeBackend({
    "GET /auth/me": { body: { user: admin } },
    "GET /admin/stats": { body: { stats } },
    "GET /admin/users": { body: { users: [], total: 0, page: 1, pages: 1 } },
  });
  renderWithRouter(<AuthProvider><AdminDashboard /></AuthProvider>, { route: "/admin" });
}
const card = (label) => screen.getByText(label).closest("a, div.rounded-xl");

describe("AdminDashboard insights", () => {
  it("shows revenue per currency, reviews, timing, verification and applications", async () => {
    renderDashboard(baseStats);
    await screen.findByText("Services & engagement");

    const revenue = card("Revenue");
    expect(within(revenue).getByText("BDT 4,500 + USD 20")).toBeInTheDocument();
    expect(within(revenue).getByText(/Last 30 days: BDT 1,500 · 2 orders awaiting payment/)).toBeInTheDocument();
    expect(revenue).toHaveAttribute("href", "/admin/orders");

    expect(within(card("Reviews to work on")).getByText("2")).toBeInTheDocument();
    expect(within(card("Average time to complete")).getByText("2.5 d")).toBeInTheDocument();
    expect(within(card("Verified emails")).getByText("75%")).toBeInTheDocument();
    expect(within(card("Verified emails")).getByText("3 of 4 applicants")).toBeInTheDocument();
    expect(within(card("Tracked applications")).getByText("6")).toBeInTheDocument();
  });

  it("shows dashes instead of misleading numbers when there is no data yet", async () => {
    renderDashboard({
      ...baseStats,
      applicants: 0,
      verifiedApplicants: 0,
      business: { ...baseStats.business, testMode: false, revenue: [], revenueLast30Days: [] },
      reviews: { ...baseStats.reviews, completedLast90Days: 0, avgDaysToComplete: null },
    });
    await screen.findByText("Services & engagement");
    expect(within(card("Revenue")).getByText("BDT 0")).toBeInTheDocument();
    expect(within(card("Average time to complete")).getByText("—")).toBeInTheDocument();
    expect(within(card("Average time to complete")).getByText("No reviews completed in the last 90 days")).toBeInTheDocument();
    expect(within(card("Verified emails")).getByText("—")).toBeInTheDocument();
  });
});

// Feature 3: the automatic daily check reports what it did.
describe("AdminDashboard daily check", () => {
  it("shows when the daily check last ran and what it did", async () => {
    renderDashboard({ ...baseStats, dailyCheck: { lastRunAt: "2026-12-05T03:00:00Z", lastResult: { checked: 12, newlyBroken: 1, archived: 2 }, archiveAfterDays: 30 } });
    expect(await screen.findByText(/12 official links checked, 1 newly broken, 2 expired listings archived\./)).toBeInTheDocument();
    expect(screen.getByText("Listings are archived 30 days after their deadline.")).toBeInTheDocument();
  });

  it("says so when it has not run yet", async () => {
    renderDashboard({ ...baseStats, dailyCheck: null });
    expect(await screen.findByText(/has not run yet/)).toBeInTheDocument();
  });
});

describe("AdminDashboard database storage (Phase 4)", () => {
  const storage = (percent, level) => ({ usedMb: Math.round(5.12 * percent * 10) / 10, limitMb: 512, percent, level, filesMb: 1.5 });

  it("shows the meter, and no warning while there is plenty of room", async () => {
    renderDashboard({ ...baseStats, storage: storage(0.4, "ok") });
    const meter = await screen.findByRole("meter", { name: "Database storage used" });
    expect(meter).toHaveAttribute("aria-valuenow", "0.4");
    expect(screen.getByText(/2 MB of 512 MB/)).toBeInTheDocument();
    expect(screen.getByText(/files take 1.5 MB/)).toBeInTheDocument();
    expect(screen.queryByText(/The database is/)).not.toBeInTheDocument();
  });

  it("warns from 80%", async () => {
    renderDashboard({ ...baseStats, storage: storage(83, "warning") });
    const warning = await screen.findByRole("status");
    expect(warning).toHaveTextContent("The database is getting full: 83% used (425 MB of 512 MB).");
    expect(warning).toHaveTextContent(/deleting unused uploads/);
  });

  it("from 95% the warning is urgent and says what stops working", async () => {
    renderDashboard({ ...baseStats, storage: storage(96, "critical") });
    const alert = await screen.findByText(/The database is almost full: 96% used/);
    expect(alert.closest("[role='alert']")).toHaveTextContent(/sign-ups, applications and uploads stop working/);
  });

  it("says so when the size is not available", async () => {
    renderDashboard({ ...baseStats, storage: null });
    expect(await screen.findByText("Database size is not available right now.")).toBeInTheDocument();
  });
});

describe("AdminDashboard service enquiries", () => {
  it("shows open, new, overdue and waiting enquiries, and links to each service's open ones", async () => {
    renderDashboard({ ...baseStats, enquiries: { open: 5, new: 2, overdue: 1, waiting: 2, byService: { medical: 3, travel: 1, jobs: 1, academic: 0, relocation: 0 } } });
    const section = (await screen.findByRole("heading", { name: "Service enquiries" })).closest("section");
    expect(within(card("Open enquiries")).getByText("5")).toBeInTheDocument();
    expect(within(card("Reply overdue")).getByText("1")).toBeInTheDocument();
    expect(within(card("Waiting for the customer")).getByText("2")).toBeInTheDocument();
    expect(within(section).getByRole("link", { name: "Medical treatment 3" })).toHaveAttribute("href", "/admin/service-waitlist?service=medical");
  });

  it("is left out when the server sends no enquiry numbers", async () => {
    renderDashboard(baseStats);
    await screen.findByText("At a glance");
    expect(screen.queryByRole("heading", { name: "Service enquiries" })).not.toBeInTheDocument();
  });
});
