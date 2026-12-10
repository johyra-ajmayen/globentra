// Phase 1, task 8: country guides written by admins, in English and Bangla.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CountryPage from "./CountryPage";
import AdminCountryGuides from "./admin/AdminCountryGuides";
import AdminCountryGuideForm from "./admin/AdminCountryGuideForm";
import { fakeBackend, renderWithRoutes } from "../test/utils";
import { renderApp } from "../test/app";

const guide = {
  _id: "g1", country: "Germany", costCurrency: "EUR", tuitionFrom: 0, tuitionTo: 3000, livingPerYear: 11904,
  bdt: { tuitionFrom: 0, tuitionTo: 420000, livingPerYear: 1666560 },
  checkedAt: "2026-12-07T00:00:00Z",
  en: {
    summary: "Most public universities charge no tuition.", costs: "Show 11,904 euros a year in a blocked account.",
    englishTests: "IELTS 6.5 is common.", visaSteps: ["Get admitted", "Open a blocked account"],
    timeline: ["12 months before: shortlist"], paperwork: ["Passport", "Attested certificates"],
  },
  bn: { summary: "বেশিরভাগ সরকারি বিশ্ববিদ্যালয়ে টিউশন লাগে না।", costs: "", englishTests: "", visaSteps: ["ভর্তি নিন", "ব্লকড অ্যাকাউন্ট খুলুন"], timeline: [], paperwork: [] },
  sources: [{ label: "Federal Foreign Office", url: "https://www.auswaertiges-amt.de/" }],
};
const overview = {
  country: "Germany", total: 2, open: 2, fullyFunded: 1, bdConfirmed: 0, byType: [], degreeLevels: { bachelor: 0, master: 1, phd: 0 }, closingSoon: [],
};
const showCountry = (name = "Germany") => renderWithRoutes(<CountryPage />, { route: `/destinations/${name}`, path: "/destinations/:country" });

describe("Country guide on the country page", () => {
  it("shows the guide above the listings: costs with rough taka, steps, paperwork and sources", async () => {
    fakeBackend({ "GET /opportunities/countries/Germany": { body: overview }, "GET /country-guides/Germany": { body: { guide } } });
    showCountry();
    expect(await screen.findByRole("heading", { name: "Study guide" })).toBeInTheDocument();
    expect(screen.getByText("Most public universities charge no tuition.")).toBeInTheDocument();
    expect(screen.getByText("Checked against official sources on 7 Dec 2026")).toBeInTheDocument();
    expect(screen.getByText("€0 – €3,000")).toBeInTheDocument();
    expect(screen.getByText("About 1,666,560 taka (rough conversion)")).toBeInTheDocument();
    const visa = screen.getByRole("heading", { name: "Visa steps" }).closest("section");
    expect(within(visa).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Get admitted", "Open a blocked account"]);
    expect(screen.getByRole("heading", { name: "Paperwork to prepare in Bangladesh" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Federal Foreign Office/ })).toHaveAttribute("href", "https://www.auswaertiges-amt.de/");
    expect(screen.getByRole("heading", { name: "Opportunities in Germany" })).toBeInTheDocument(); // the listings follow
  });

  it("a guide still shows when the country has no listings yet", async () => {
    fakeBackend({ "GET /opportunities/countries/Japan": { status: 404, body: { message: "Country not found" } }, "GET /country-guides/Japan": { body: { guide: { ...guide, country: "Japan" } } } });
    showCountry("Japan");
    expect(await screen.findByRole("heading", { name: "Study guide" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("GLOBENTRA has no published opportunities in Japan yet.");
  });

  it("in Bangla, translated parts are in Bangla and the rest is in English with a note", async () => {
    await renderApp("/destinations/Germany", null, { lang: "bn", routes: {
      "GET /opportunities/countries/Germany": { body: overview }, "GET /country-guides/Germany": { body: { guide } },
    } });
    expect(screen.getByRole("heading", { name: "পড়াশোনার গাইড" })).toBeInTheDocument();
    expect(screen.getByText("বেশিরভাগ সরকারি বিশ্ববিদ্যালয়ে টিউশন লাগে না।")).toBeInTheDocument();
    expect(screen.getByText("ভর্তি নিন")).toBeInTheDocument();
    const costs = screen.getByRole("heading", { name: "খরচ" }).closest("section");
    expect(within(costs).getByText("এই অংশ এখনও বাংলায় নেই, তাই ইংরেজিতে দেখানো হচ্ছে।")).toBeInTheDocument();
    expect(within(costs).getByText("Show 11,904 euros a year in a blocked account.").closest("[lang=en]")).not.toBeNull(); // read aloud in English
  }, 20000);
});

describe("Admin: country guides", () => {
  it("lists guides with their status and what is still empty", async () => {
    fakeBackend({ "GET /admin/country-guides": { body: { guides: [
      { _id: "g1", country: "Germany", isPublished: true, checkedAt: "2026-12-07T00:00:00Z", gaps: { en: [], bn: ["costs"] } },
      { _id: "g2", country: "Japan", isPublished: false, checkedAt: null, gaps: { en: [], bn: [] } },
    ] } } });
    renderWithRoutes(<AdminCountryGuides />);
    expect(await screen.findByRole("link", { name: "Germany" })).toHaveAttribute("href", "/admin/country-guides/g1");
    const [, germany, japan] = screen.getAllByRole("row");
    expect(germany).toHaveTextContent("Published");
    expect(germany).toHaveTextContent("Bangla costs");
    expect(japan).toHaveTextContent("Draft");
    expect(japan).toHaveTextContent("Not checked");
  });

  it("writes a new guide in both languages, one list item per line", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({ "POST /admin/country-guides": ({ body }) => ({ status: 201, body: { guide: { ...body, _id: "new1" } } }) });
    renderWithRoutes(<AdminCountryGuideForm />, { route: "/admin/country-guides/new", path: "/admin/country-guides/:id", routes: { "/admin/country-guides/new1": <p>Saved page</p> } });
    await user.type(screen.getByLabelText("Country"), "Canada");
    await user.type(screen.getByLabelText("Currency of the figures"), "cad");
    await user.type(screen.getByLabelText("Living costs per year"), "23448");
    await user.type(screen.getByLabelText("Official sources"), "IRCC | https://www.canada.ca/");
    await user.type(screen.getByLabelText("English summary"), "Good universities.");
    await user.type(screen.getByLabelText("English visa steps"), "Get a letter of acceptance{Enter}{Enter}Apply online");
    await user.type(screen.getByLabelText("Bangla summary"), "ভালো বিশ্ববিদ্যালয়।");
    await user.click(screen.getByRole("button", { name: "Save guide" }));

    expect(await screen.findByText("Saved page")).toBeInTheDocument();
    const body = fake.calls.find((c) => c.method === "POST").body;
    expect(body).toMatchObject({
      country: "Canada", costCurrency: "CAD", livingPerYear: 23448, tuitionFrom: null, isPublished: false, checkedAt: null,
      sources: [{ label: "IRCC", url: "https://www.canada.ca/" }],
      en: { summary: "Good universities.", visaSteps: ["Get a letter of acceptance", "Apply online"] },
      bn: { summary: "ভালো বিশ্ববিদ্যালয়।", visaSteps: [] },
    });
  });

  it("edits one-time costs for the cost planner: add, tick proof of funds, remove; empty rows are left out", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /admin/country-guides/g1": { body: { guide: { ...guide, oneTimeCosts: [{ labelEn: "Visa fee", labelBn: "ভিসা ফি", amount: 75, currency: "EUR", proofOfFunds: false }] } } },
      "PUT /admin/country-guides/g1": ({ body }) => ({ body: { guide: { ...guide, ...body } } }),
    });
    renderWithRoutes(<AdminCountryGuideForm />, { route: "/admin/country-guides/g1", path: "/admin/country-guides/:id" });
    expect(await screen.findByLabelText("Name (English)")).toHaveValue("Visa fee");

    await user.click(screen.getByRole("button", { name: "Add a one-time cost" }));
    await user.type(screen.getAllByLabelText("Name (English)")[1], "Blocked account");
    await user.type(screen.getAllByLabelText("Amount")[1], "11904");
    await user.type(screen.getAllByLabelText("Currency")[1], "eur");
    await user.click(screen.getAllByLabelText("Proof of funds")[1]);
    await user.click(screen.getByRole("button", { name: "Add a one-time cost" })); // left empty
    await user.click(screen.getByRole("button", { name: "Save guide" }));

    await waitFor(() => expect(fake.calls.find((c) => c.method === "PUT")?.body.oneTimeCosts).toEqual([
      { labelEn: "Visa fee", labelBn: "ভিসা ফি", amount: 75, currency: "EUR", proofOfFunds: false },
      { labelEn: "Blocked account", labelBn: "", amount: 11904, currency: "EUR", proofOfFunds: true },
    ]));

    await user.click(screen.getByRole("button", { name: "Remove one-time cost 1: Visa fee" }));
    expect(screen.getAllByLabelText("Name (English)")[0]).toHaveValue("Blocked account");
  });

  it("shows the server's reason when publishing is refused", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /admin/country-guides/g1": { body: { guide: { ...guide, sources: [], isPublished: false } } },
      "PUT /admin/country-guides/g1": { status: 400, body: { message: "Add at least one official source before publishing" } },
    });
    renderWithRoutes(<AdminCountryGuideForm />, { route: "/admin/country-guides/g1", path: "/admin/country-guides/:id" });
    expect(await screen.findByLabelText("English visa steps")).toHaveValue("Get admitted\nOpen a blocked account");
    await user.click(screen.getByLabelText("Published (shown on the country page)"));
    await user.click(screen.getByRole("button", { name: "Save guide" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Add at least one official source before publishing");
  });
});
