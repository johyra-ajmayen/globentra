// "My Dashboard": banners and numbers come from the backend's real data.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider } from "../context/AuthContext";
import DashboardPage from "./DashboardPage";
import { fakeBackend, renderWithRouter } from "../test/utils";

const student = { id: "u1", fullName: "Amina Rahman", email: "amina@test.local", role: "applicant", emailVerified: false };
const dashboard = {
  user: { fullName: "Amina Rahman" },
  saved: { count: 4, upcomingDeadlines: [{ _id: "o1", title: "DAAD Scholarship", country: "Germany", type: "scholarship", deadline: "2027-01-15T00:00:00Z" }] },
  requests: {
    total: 3, pending: 1, inReview: 0, needsInfo: 1, completed: 1, readyFiles: 1, awaitingPayment: 1,
    needsReply: [{ _id: "r1", title: "My Harvard SOP" }],
    recent: [{ _id: "r1", title: "My Harvard SOP", serviceType: "check", documentType: "sop", status: "needs-info", updatedAt: "2026-12-01T10:00:00Z", hasReturnedFile: false }],
  },
  applications: { total: 2, active: 1, waiting: 1, offers: 0, upcomingDeadlines: [] },
  closingSoon: [],
};

function renderDashboard(routes) {
  localStorage.setItem("globentra_token", "saved");
  const fake = fakeBackend({ "GET /auth/me": { body: { user: student } }, ...routes });
  renderWithRouter(<AuthProvider><DashboardPage /></AuthProvider>, { route: "/dashboard" });
  return fake;
}

describe("DashboardPage", () => {
  it("greets the person and shows their real numbers", async () => {
    renderDashboard({ "GET /dashboard": { body: dashboard } });
    expect(await screen.findByRole("heading", { name: "Welcome back, Amina." })).toBeInTheDocument();
    const savedTile = screen.getByText("Saved opportunities").closest("a");
    expect(within(savedTile).getByText("4")).toBeInTheDocument();
    expect(savedTile).toHaveAttribute("href", "/saved");
    expect(screen.getByText("DAAD Scholarship")).toBeInTheDocument();
  });

  it("shows banners for a question from the team, an unpaid request, and an unverified email", async () => {
    renderDashboard({ "GET /dashboard": { body: dashboard } });
    expect(await screen.findByText(/Our team needs more information on 1 request/)).toBeInTheDocument();
    expect(screen.getByText(/1 document request is waiting for payment/)).toBeInTheDocument();
    expect(screen.getByText(/Please verify your email/)).toBeInTheDocument();
  });

  it("has no banners when nothing needs attention", async () => {
    renderDashboard({
      "GET /dashboard": { body: { ...dashboard, requests: { ...dashboard.requests, needsInfo: 0, needsReply: [], awaitingPayment: 0 } } },
    });
    await screen.findByText("Saved opportunities");
    expect(screen.queryByText(/needs more information/)).not.toBeInTheDocument();
    expect(screen.queryByText(/waiting for payment/)).not.toBeInTheDocument();
  });

  it("shows the error with a working 'Try again'", async () => {
    const user = userEvent.setup();
    let calls = 0;
    renderDashboard({
      "GET /dashboard": () => (++calls === 1 ? { status: 500, body: { message: "Could not load your dashboard" } } : { body: dashboard }),
    });
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load your dashboard");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Saved opportunities")).toBeInTheDocument();
  });
});
