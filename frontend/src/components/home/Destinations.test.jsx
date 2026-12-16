// Destinations: real photos where we have them, every kind of opportunity per country and
// one-tap kind filters. On the homepage, the first countries and a tile that opens the countries
// page (/destinations); that page has every country, a search box and sorting.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Destinations from "./Destinations";
import { HomepageProvider } from "../../context/HomepageProvider";
import { fakeBackend, renderWithRouter } from "../../test/utils";

const destinations = [
  { country: "Germany", total: 5, types: { scholarship: 3, fellowship: 1, course: 1 } },
  { country: "Japan", total: 3, types: { scholarship: 2, exchange: 1 } },
  { country: "Atlantis", total: 1, types: { event: 1 } },
];

function show(body, places, { full = false, route = "/" } = {}) {
  fakeBackend({
    "GET /homepage": { body: { published: false, homepage: null } },
    "GET /opportunities/filters": { body },
    ...(places ? { "GET /services/options/places": { body: { places } } } : {}),
  });
  renderWithRouter(<HomepageProvider><Destinations full={full} /></HomepageProvider>, { route });
}

const tile = async (name) => (await screen.findByRole("heading", { name })).closest("a");

describe("Destinations", () => {
  it("shows a photo behind countries we have one for", async () => {
    show({ countries: ["Germany", "Atlantis"], destinations });
    const germany = await tile("Germany");
    const atlantis = await tile("Atlantis");
    expect(germany.querySelector("img")).toHaveAttribute("src", "/images/places/germany.webp");
    expect(germany.querySelector("img")).toHaveAttribute("alt", "");
    expect(atlantis.querySelector("img")).toBeNull(); // the illustrated tile instead
    expect(germany).toHaveAttribute("href", "/destinations/Germany"); // the country guide
  });

  it("shows every kind of opportunity a country has", async () => {
    show({ countries: ["Germany", "Japan", "Atlantis"], destinations });
    const germany = await tile("Germany");
    expect(within(germany).getByText("5 options")).toBeInTheDocument();
    expect(germany).toHaveTextContent("3 Scholarships, 1 Fellowships, 1 Online courses");
  });

  it("filters countries by kind with one tap; the country page opens on that kind", async () => {
    show({ countries: ["Germany", "Japan", "Atlantis"], destinations });
    await tile("Germany");
    const filters = screen.getByRole("group", { name: "Show countries with" });
    // Only kinds that have listings get a filter
    expect(within(filters).queryByRole("button", { name: /Universities/ })).toBeNull();

    await userEvent.click(within(filters).getByRole("button", { name: /Exchange programs/ }));
    expect(within(filters).getByRole("button", { name: /Exchange programs/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("heading", { name: "Germany" })).toBeNull();
    expect(await tile("Japan")).toHaveAttribute("href", "/destinations/Japan?kind=exchange");
    // The last tile opens the countries page with the same kind chosen
    expect(screen.getByRole("link", { name: /See every country/ })).toHaveAttribute("href", "/destinations?kind=exchange");

    await userEvent.click(within(filters).getByRole("button", { name: /Everything/ }));
    expect(await tile("Germany")).toBeInTheDocument();
  });

  it("the homepage shows the first seven countries; the last tile opens the countries page", async () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ country: `Land ${i + 1}`, total: 10 - i, types: { scholarship: 10 - i } }));
    show({ countries: many.map((d) => d.country), destinations: many });
    await tile("Land 7");
    expect(screen.queryByRole("heading", { name: "Land 8" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull(); // no separate button
    const all = screen.getByRole("link", { name: /See every country/ });
    expect(all).toHaveAttribute("href", "/destinations");
    expect(all).toHaveTextContent("All 10 countries, with search and more filters.");
  });

  it("the countries page lists every country, searches by name and sorts A to Z", async () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ country: `Land ${i + 1}`, total: 10 - i, types: { scholarship: 10 - i } }));
    show({ countries: [], destinations: [...many, ...destinations] }, null, { full: true, route: "/destinations" });
    expect(await screen.findByRole("heading", { level: 1, name: "Every country" })).toBeInTheDocument();
    expect(await tile("Land 10")).toBeInTheDocument(); // all of them, no limit
    expect(screen.queryByRole("link", { name: /See every country/ })).toBeNull();

    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Search countries"), "jap");
    expect(await tile("Japan")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Germany" })).toBeNull();
    await user.clear(screen.getByLabelText("Search countries"));
    await user.type(screen.getByLabelText("Search countries"), "zzz");
    expect(screen.getByRole("status")).toHaveTextContent("No country matches “zzz”.");
    await user.click(screen.getAllByRole("button", { name: "Clear search" })[0]);
    expect(await tile("Germany")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Sort"), "az");
    const names = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(names.slice(0, 3)).toEqual(["Atlantis", "Germany", "Japan"]);
  });

  it("the countries page keeps the chosen kind in the address", async () => {
    show({ countries: [], destinations }, null, { full: true, route: "/destinations?kind=exchange" });
    expect(await tile("Japan")).toHaveAttribute("href", "/destinations/Japan?kind=exchange");
    expect(screen.queryByRole("heading", { name: "Germany" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Everything/ }));
    expect(await tile("Germany")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/destinations$/);
  });

  it("adds treatment, travel and other services; every country opens its own page", async () => {
    show({ countries: ["Germany", "Japan", "Atlantis"], destinations }, [
      { country: "Thailand", total: 3, services: { medical: 1, travel: 2 } },
      { country: "Japan", total: 1, services: { jobs: 1 } },
    ]);
    // Every country opens its own page, also one with only service options
    expect(await tile("Thailand")).toHaveAttribute("href", "/destinations/Thailand");
    expect(await tile("Japan")).toHaveAttribute("href", "/destinations/Japan"); // it has opportunities too
    expect(within(await tile("Japan")).getByText("4 options")).toBeInTheDocument();

    const filters = screen.getByRole("group", { name: "Show countries with" });
    await userEvent.click(within(filters).getByRole("button", { name: /Medical/ }));
    expect(screen.queryByRole("heading", { name: "Germany" })).toBeNull();
    expect(await tile("Thailand")).toHaveAttribute("href", "/destinations/Thailand?kind=medical");
    expect(screen.getByRole("link", { name: /See every country/ })).toHaveAttribute("href", "/destinations?kind=medical");
  });

  it("still works with a backend that only sends country names", async () => {
    show({ countries: ["Germany"] });
    expect(await tile("Germany")).toHaveAttribute("href", "/destinations/Germany");
  });
});
