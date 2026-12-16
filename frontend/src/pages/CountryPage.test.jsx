// Country pages: everything in one country (study and research cards, the help we offer there,
// the guide and real counts), one-tap kinds, and an honest empty state.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp } from "../test/app";

const overview = {
  country: "India", total: 2, open: 2, fullyFunded: 1, bdConfirmed: 1,
  byType: [{ type: "scholarship", count: 1 }, { type: "fellowship", count: 1 }],
  degreeLevels: { bachelor: 0, master: 1, phd: 1 },
  closingSoon: [],
};
const opps = [
  { _id: "o1", title: "ICCR Scholarship", organization: "ICCR", type: "scholarship", country: "India", deadline: "2027-03-01T00:00:00Z", fundingType: "fully-funded", degreeLevels: ["master"] },
  { _id: "o2", title: "IISc Research Fellowship", organization: "IISc", type: "fellowship", country: "India", degreeLevels: ["phd"] },
];
const options = [
  { _id: "s1", service: "medical", title: "Knee replacement in Chennai", country: "India", city: "Chennai", summary: "Hospitals compared.", costFrom: 600000, costTo: 900000, includes: ["A shortlist"] },
  { _id: "s2", service: "travel", title: "Kerala family trip", country: "India", summary: "A week in Kerala.", costFrom: 80000 },
];
const filters = { destinations: [{ country: "India", total: 2, types: { scholarship: 1, fellowship: 1 } }] };

async function setup(routes = {}, route = "/destinations/India") {
  return renderApp(route, null, { routes: {
    "GET /opportunities/countries/India": { body: overview },
    "GET /country-guides/India": { status: 404, body: {} },
    "GET /opportunities/filters": { body: filters },
    "GET /services/options": ({ url }) => (/country=India/.test(url) ? { body: { options } } : { status: 400, body: {} }),
    "GET /opportunities": ({ url }) => {
      const type = new URL(url, "http://x").searchParams.get("type");
      const list = type ? opps.filter((o) => o.type === type) : opps;
      return { body: { opportunities: list, total: list.length, page: 1, pages: 1 } };
    },
    ...routes,
  } });
}

describe("Country page", () => {
  it("shows every kind of listing in the country: study cards and help we offer, with photos", async () => {
    const fake = await setup();
    expect(await screen.findByRole("heading", { level: 1, name: /India/ })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Study and research in India" })).toBeInTheDocument();
    expect(await screen.findByText("ICCR Scholarship")).toBeInTheDocument();
    expect(screen.getByText("IISc Research Fellowship")).toBeInTheDocument();

    const help = screen.getByRole("region", { name: "Help we offer in India" });
    expect(within(help).getByRole("heading", { name: "Knee replacement in Chennai" })).toBeInTheDocument();
    // "Ask about this" opens the service with that option already chosen
    expect(within(help).getByRole("link", { name: /Ask about this: Knee replacement in Chennai/ }))
      .toHaveAttribute("href", "/services/medical?country=India&option=s1#ask");
    expect(help.querySelectorAll("img").length).toBe(2); // every option has a photo

    expect(screen.getByRole("link", { name: /1\s*Fully funded/ })).toHaveAttribute("href", "/opportunities?country=India&funding=fully-funded");
    expect(screen.getByRole("link", { name: "All countries" })).toHaveAttribute("href", "/#destinations");
    expect(fake.calls.some((c) => c.path === "/services/options" && /country=India/.test(c.url))).toBe(true);
  });

  it("one tap shows one kind, and a link can open on that kind", async () => {
    const user = userEvent.setup();
    await setup();
    const chips = await screen.findByRole("group", { name: "Show" });
    await user.click(within(chips).getByRole("button", { name: /Medical/ }));
    expect(within(chips).getByRole("button", { name: /Medical/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("heading", { name: "Study and research in India" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Knee replacement in Chennai" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Kerala family trip" })).toBeNull();

    await user.click(within(chips).getByRole("button", { name: /Fellowships/ }));
    expect(await screen.findByText("IISc Research Fellowship")).toBeInTheDocument();
    expect(screen.queryByText("ICCR Scholarship")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Knee replacement in Chennai" })).toBeNull();
  });

  it("opens on the kind chosen on the homepage", async () => {
    await setup({}, "/destinations/India?kind=travel");
    expect(await screen.findByRole("heading", { name: "Kerala family trip" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Knee replacement in Chennai" })).toBeNull();
  });

  it("a country with only service options still has its page", async () => {
    await setup({
      "GET /opportunities/countries/Thailand": { status: 404, body: { message: "Country not found" } },
      "GET /country-guides/Thailand": { status: 404, body: {} },
      "GET /services/options": { body: { options: [{ _id: "t1", service: "travel", title: "Bangkok city break", country: "Thailand", summary: "Four days." }] } },
    }, "/destinations/Thailand");
    expect(await screen.findByRole("heading", { name: "Bangkok city break" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Study and research/ })).toBeNull();
  });

  it("a country with nothing yet says so and offers free help", async () => {
    await setup({
      "GET /opportunities/countries/Atlantis": { status: 404, body: { message: "Country not found" } },
      "GET /country-guides/Atlantis": { status: 404, body: {} },
      "GET /services/options": { body: { options: [] } },
    }, "/destinations/Atlantis");
    expect(await screen.findByText("Nothing is listed in Atlantis yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Ask for free help$/ })).toHaveAttribute("href", "/services");
  });
});
