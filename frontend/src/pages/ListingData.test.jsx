// Phase 1, task 5: the new listing data (TOEFL, Duolingo, CGPA, yearly costs) for students, and
// the admin "listing completeness" score with its filter.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminOpportunities from "./admin/AdminOpportunities";
import { fakeBackend, renderWithRouter } from "../test/utils";
import { opportunity, renderApp } from "../test/app";

const rich = {
  ...opportunity, toeflMin: 88, duolingoMin: 115, cgpaMin: 3, cgpaScale: 4,
  costCurrency: "EUR", tuitionPerYear: 0, livingCostPerYear: 11904,
};

describe("listing data on the opportunity page", () => {
  it("shows the English tests, minimum CGPA and yearly costs in Key facts", async () => {
    await renderApp("/opportunities/o1", null, { routes: { "GET /opportunities/o1": { body: { opportunity: rich } } } });
    expect(await screen.findByText("Minimum TOEFL iBT")).toBeInTheDocument();
    expect(screen.getByText("88")).toBeInTheDocument();
    expect(screen.getByText("115")).toBeInTheDocument();
    expect(screen.getByText("3 out of 4")).toBeInTheDocument();
    expect(screen.getByText("No tuition")).toBeInTheDocument();
    expect(screen.getByText("11,904 EUR")).toBeInTheDocument();
  }, 20000);

  it("leaves out facts the listing does not have", async () => {
    await renderApp("/opportunities/o1");
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByText("Minimum TOEFL iBT")).toBeNull();
    expect(screen.queryByText("Living cost per year")).toBeNull();
  }, 20000);

  it("in Bangla too", async () => {
    await renderApp("/opportunities/o1", null, { lang: "bn", routes: { "GET /opportunities/o1": { body: { opportunity: rich } } } });
    expect(await screen.findByText("ন্যূনতম সিজিপিএ")).toBeInTheDocument();
    expect(screen.getByText("টিউশন ফি নেই")).toBeInTheDocument();
  }, 20000);
});

describe("listing completeness (admin)", () => {
  const listing = (id, title, completeness) => ({ ...opportunity, _id: id, title, status: "draft", completeness });
  it("shows each listing's score with what is missing, and filters incomplete listings", async () => {
    const fake = fakeBackend({
      "GET /admin/opportunities": { body: { opportunities: [
        listing("a", "Complete one", { score: 100, missing: [] }),
        listing("b", "Patchy one", { score: 38, missing: [{ key: "english", label: "English test minimum (IELTS, TOEFL or Duolingo)" }] }),
      ], total: 2, page: 1, pages: 1 } },
      "GET /admin/opportunities/facets": { body: { total: 2, uncategorized: 0, categories: [], countries: [] } },
    });
    renderWithRouter(<AdminOpportunities />, { route: "/admin/opportunities" });
    const row = async (title) => (await screen.findAllByText(title))[0].closest("tr");
    expect(within(await row("Complete one")).getByText("100% complete")).toBeInTheDocument();
    const patchy = within(await row("Patchy one"));
    expect(patchy.getByText("38% complete")).toBeInTheDocument();
    expect(patchy.getByText(/Missing: English test minimum/)).toBeInTheDocument(); // read out to screen readers

    await userEvent.selectOptions(screen.getByLabelText("Filter by completeness"), "no");
    await waitFor(() => expect(fake.calls.some((c) => c.path === "/admin/opportunities" && /complete=no/.test(c.url))).toBe(true));
    expect(await screen.findByRole("button", { name: /Remove Completeness: Incomplete listings filter/ })).toBeInTheDocument();
  });
});
