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
  nextSteps: [
    { key: "reply", count: 1, title: "My Harvard SOP", to: "/document-studio?tab=requests" },
    { key: "start", title: "DAAD Scholarship", deadline: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(), to: "/opportunities/o1" },
    { key: "pay", count: 2, to: "/orders" },
  ],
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

  it("the welcome banner sums up where the student stands, with quick actions and tools", async () => {
    renderDashboard({ "GET /dashboard": { body: { ...dashboard, applications: { ...dashboard.applications, offers: 1 } } } });
    expect(await screen.findByText(/Congratulations on your offer!/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Book a consultation" })).toHaveAttribute("href", "/consultations");
    const tools = screen.getByRole("heading", { name: "Your planning tools" }).closest("section");
    expect(within(tools).getByRole("link", { name: "Cost planner" })).toHaveAttribute("href", "/cost-planner");
    expect(within(tools).getByRole("link", { name: "Community" })).toHaveAttribute("href", "/community");
  });

  it("for someone who chose other services than study, it shows their enquiries and services, not the study panels", async () => {
    localStorage.setItem("globentra_token", "saved");
    fakeBackend({
      "GET /auth/me": { body: { user: { ...student, serviceInterests: ["medical", "relocation"] } } },
      "GET /dashboard": { body: dashboard },
      "GET /services/enquiries": { body: { enquiries: [{ reference: "MED-1001", service: "medical", status: "waiting-customer", needsAction: true }], waitingForVerification: 0 } },
    });
    renderWithRouter(<AuthProvider><DashboardPage /></AuthProvider>, { route: "/dashboard" });
    expect(await screen.findByRole("heading", { name: "Welcome back, Amina." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ask for free help" })).toHaveAttribute("href", "/services");
    expect(await screen.findByRole("link", { name: /Medical treatment abroad MED-1001/ })).toHaveAttribute("href", "/enquiries/MED-1001");
    const services = screen.getByRole("heading", { name: "Your services" }).closest("section");
    expect(within(services).getByRole("link", { name: "Medical treatment abroad" })).toHaveAttribute("href", "/services/medical");
    expect(within(services).getByRole("link", { name: "Relocation and family" })).toHaveAttribute("href", "/services/relocation");
    expect(within(services).queryByRole("link", { name: "Study abroad" })).not.toBeInTheDocument();
    // No study panels or study tools.
    expect(screen.queryByText("Saved opportunities")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Book a consultation" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Cost planner" })).not.toBeInTheDocument();
  });

  it("counts a single deadline in the singular", async () => {
    renderDashboard({ "GET /dashboard": { body: { ...dashboard, applications: { ...dashboard.applications, upcomingDeadlines: [{ _id: "a9", title: "Erasmus application", status: "preparing", deadline: "2099-01-01T00:00:00Z", checklistDone: 1, checklistTotal: 4 }] } } } });
    expect(await screen.findByText(/You have 1 application deadline in the next 60 days/)).toBeInTheDocument();
  });

  it("starts with the most urgent next steps, in order, each with a way to act", async () => {
    renderDashboard({ "GET /dashboard": { body: dashboard } });
    const panel = (await screen.findByRole("heading", { name: "Your next steps" })).closest("section");
    const items = within(panel).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[0]).toHaveTextContent("Our team has a question about “My Harvard SOP”.");
    expect(within(items[0]).getByRole("link", { name: "Reply" })).toHaveAttribute("href", "/document-studio?tab=requests");
    expect(items[1]).toHaveTextContent("Start your application for DAAD Scholarship, which you saved.");
    expect(items[1]).toHaveTextContent("3 days left"); // exact moment: 3 days from now (task 11)
    expect(items[1]).toHaveTextContent(/Bangladesh time/);
    expect(within(items[1]).getByRole("link", { name: "Track it" })).toHaveAttribute("href", "/opportunities/o1");
    expect(items[2]).toHaveTextContent("Pay for 2 document services so our team can start.");
    // The panel comes before everything else on the page.
    expect(panel.compareDocumentPosition(screen.getByText("Saved opportunities")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText(/Please verify your email/)).toBeInTheDocument();
  });

  it("says so when there is nothing to do, and ignores steps it does not know", async () => {
    renderDashboard({ "GET /dashboard": { body: { ...dashboard, nextSteps: [{ key: "from-the-future", to: "/x" }] } } });
    expect(await screen.findByText(/You're all caught up/)).toBeInTheDocument();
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
