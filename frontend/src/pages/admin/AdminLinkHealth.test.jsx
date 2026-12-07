// Official-link health (Module 21): "Check links" on the list, the panel on an opportunity's page,
// and the dashboard notice.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import AdminOpportunities from "./AdminOpportunities";
import AdminOpportunityDetail from "./AdminOpportunityDetail";
import AdminDashboard from "./AdminDashboard";
import { AuthProvider } from "../../context/AuthContext";
import { fakeBackend, renderWithRouter } from "../../test/utils";

const now = "2026-12-01T10:00:00Z";
const base = {
  type: "scholarship", country: "Germany", organization: "DAAD", status: "draft", verified: false, deadline: null,
  categories: [], image: "", officialLink: "https://example.com/daad", description: "About", degreeLevels: [],
  subjects: [], requiredDocuments: [], importantDates: [], sourceLinks: [], fundingType: "fully-funded",
  bangladeshEligibility: { status: "needs-verification", note: "" }, createdAt: now, updatedAt: now,
};
const broken = { status: "broken", httpStatus: 404, finalUrl: "https://example.com/daad", note: "The page was not found.", checkedAt: now };
const listRoutes = (opportunities) => ({
  "GET /admin/opportunities": { body: { opportunities, total: opportunities.length, page: 1, pages: 1 } },
  "GET /admin/opportunities/facets": { body: { total: 2, uncategorized: 0, categories: [], countries: [] } },
});
const listCalls = (fake) => fake.calls.filter((c) => c.path === "/admin/opportunities").map((c) => c.url);

describe("opportunity list", () => {
  it("shows a badge only for links with a problem", async () => {
    fakeBackend(listRoutes([
      { ...base, _id: "a", title: "Broken one", linkCheck: broken },
      { ...base, _id: "b", title: "Fine one", linkCheck: { ...broken, status: "ok", note: "" } },
      { ...base, _id: "c", title: "Unchecked one", linkCheck: null },
    ]));
    renderWithRouter(<AdminOpportunities />, { route: "/admin/opportunities" });
    const row = (title) => screen.getAllByText(title)[0].closest("tr");
    await screen.findAllByText("Broken one");
    expect(within(row("Broken one")).getByText("Link broken")).toBeInTheDocument();
    expect(within(row("Fine one")).queryByText(/Link /)).toBeNull();
    expect(within(row("Unchecked one")).queryByText(/Link /)).toBeNull();
  });

  it("the link filter can come from the address (dashboard link) and is shown as a chip", async () => {
    const fake = fakeBackend(listRoutes([]));
    renderWithRouter(<AdminOpportunities />, { route: "/admin/opportunities?link=problems" });
    await waitFor(() => expect(listCalls(fake).at(-1)).toContain("link=problems"));
    expect(screen.getByRole("button", { name: "Remove Official link: Needs a look filter" })).toBeInTheDocument();
    expect(screen.getByLabelText("Filter by official link")).toHaveValue("problems");
  });

  it("'Check links' runs a batch, reports it, reloads the list and offers the problem filter", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      ...listRoutes([{ ...base, _id: "a", title: "Broken one", linkCheck: null }]),
      "POST /admin/opportunities/check-links": {
        body: { checked: 12, remaining: 3, counts: { ok: 9, moved: 1, unsure: 1, broken: 1, blocked: 0 }, results: [] },
      },
    });
    renderWithRouter(<AdminOpportunities />, { route: "/admin/opportunities" });
    await screen.findAllByText("Broken one");
    const loadsBefore = listCalls(fake).length;

    await user.click(screen.getByRole("button", { name: "Check links" }));
    expect(await screen.findByText(/Checked 12 links: 9 working, 2 to look at, 1 broken\. 3 more to check/)).toBeInTheDocument();
    await waitFor(() => expect(listCalls(fake).length).toBeGreaterThan(loadsBefore));

    await user.click(screen.getByRole("button", { name: "Show links that need a look" }));
    await waitFor(() => expect(listCalls(fake).at(-1)).toContain("link=problems"));
  });

  it("a refused batch shows the reason", async () => {
    const user = userEvent.setup();
    fakeBackend({
      ...listRoutes([]),
      "POST /admin/opportunities/check-links": { status: 429, body: { message: "Too many link checks. Please try again in an hour." } },
    });
    renderWithRouter(<AdminOpportunities />, { route: "/admin/opportunities" });
    await user.click(await screen.findByRole("button", { name: "Check links" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many link checks");
  });
});

describe("opportunity page", () => {
  const renderDetail = (routes) => {
    const fake = fakeBackend(routes);
    renderWithRouter(
      <Routes><Route path="/admin/opportunities/:id" element={<AdminOpportunityDetail />} /></Routes>,
      { route: "/admin/opportunities/a" }
    );
    return fake;
  };

  it("shows the last result and can check again", async () => {
    const user = userEvent.setup();
    const fake = renderDetail({
      "GET /admin/opportunities/a": { body: { opportunity: { ...base, _id: "a", title: "DAAD", linkCheck: broken } } },
      "POST /admin/opportunities/a/check-link": { body: { linkCheck: { ...broken, status: "ok", httpStatus: 200, note: "" } } },
    });
    expect(await screen.findByText("Link broken")).toBeInTheDocument();
    expect(screen.getByText("The page was not found.")).toBeInTheDocument();
    expect(screen.getByText(/HTTP 404/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Check link now" }));
    expect(await screen.findByText("Link works")).toBeInTheDocument();
    expect(fake.calls.some((c) => c.method === "POST" && c.path === "/admin/opportunities/a/check-link")).toBe(true);
  });

  it("a never-checked link says so; publishing keeps the shown result", async () => {
    const user = userEvent.setup();
    renderDetail({
      "GET /admin/opportunities/a": { body: { opportunity: { ...base, _id: "a", title: "DAAD", verified: true, linkCheck: broken } } },
      // like the real server, the saved entry comes back WITHOUT the link check
      "PUT /admin/opportunities/a": ({ body }) => ({ body: { opportunity: { ...base, _id: "a", title: "DAAD", verified: true, ...body } } }),
    });
    await screen.findByText("Link broken");
    await user.click(screen.getByRole("button", { name: /^Publish/ }));
    await screen.findByText(/Students can now see it/);
    expect(screen.getByText("Link broken")).toBeInTheDocument();
  });

  it("never checked", async () => {
    renderDetail({ "GET /admin/opportunities/a": { body: { opportunity: { ...base, _id: "a", title: "DAAD", linkCheck: null } } } });
    expect(await screen.findByText("Link not checked")).toBeInTheDocument();
    expect(screen.getByText(/has not visited this link yet/)).toBeInTheDocument();
  });
});

describe("dashboard notice", () => {
  const stats = (links) => ({
    totalUsers: 1, applicants: 1, admins: 1, inactive: 0, newThisWeek: 0,
    opportunities: { total: 3, published: 2, draft: 1, archived: 0, scholarships: 2 },
    byType: [], recentOpportunities: [], closingSoon: [],
    documents: { templatesTotal: 0, templatesActive: 0, requestsTotal: 0, requestsPending: 0, requestsInReview: 0 },
    verifiedApplicants: 0,
    business: { testMode: true, revenue: [], revenueLast30Days: [], orders: { pending: 0, paid: 0, failed: 0, cancelled: 0, refunded: 0 } },
    reviews: { pending: 0, "in-review": 0, "needs-info": 0, completed: 0, completedLast90Days: 0, avgDaysToComplete: null },
    applications: { total: 0, inProgress: 0, awaitingDecision: 0, offers: 0, byStatus: {} },
    links,
  });
  const renderDashboard = (links) => {
    localStorage.setItem("globentra_token", "saved");
    fakeBackend({
      "GET /auth/me": { body: { user: { id: "a1", fullName: "Admin", email: "admin@test.local", role: "admin", twoFactorEnabled: true } } },
      "GET /admin/stats": { body: { stats: stats(links) } },
      "GET /admin/users": { body: { users: [], total: 0, page: 1, pages: 1 } },
    });
    renderWithRouter(<AuthProvider><AdminDashboard /></AuthProvider>, { route: "/admin" });
  };

  it("points to the links that need a look", async () => {
    renderDashboard({ problems: 2, unchecked: 5 });
    const link = await screen.findByRole("link", { name: "2 official links need a look · 5 not checked yet" });
    expect(link).toHaveAttribute("href", "/admin/opportunities?link=problems");
  });

  it("stays quiet when every link is fine", async () => {
    renderDashboard({ problems: 0, unchecked: 4 });
    await screen.findByText("Services & engagement");
    expect(screen.queryByText(/need a look/)).toBeNull();
  });
});
