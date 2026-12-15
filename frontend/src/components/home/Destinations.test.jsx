// Homepage destinations: real photos where we have them, every kind of
// opportunity per country, one-tap kind filters and a "show all" toggle.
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

function show(body, places) {
  fakeBackend({
    "GET /homepage": { body: { published: false, homepage: null } },
    "GET /opportunities/filters": { body },
    ...(places ? { "GET /services/options/places": { body: { places } } } : {}),
  });
  renderWithRouter(<HomepageProvider><Destinations /></HomepageProvider>);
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

  it("filters countries by kind with one tap and links to that list", async () => {
    show({ countries: ["Germany", "Japan", "Atlantis"], destinations });
    await tile("Germany");
    const filters = screen.getByRole("group", { name: "Show countries with" });
    // Only kinds that have listings get a filter
    expect(within(filters).queryByRole("button", { name: /Universities/ })).toBeNull();

    await userEvent.click(within(filters).getByRole("button", { name: /Exchange programs/ }));
    expect(within(filters).getByRole("button", { name: /Exchange programs/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("heading", { name: "Germany" })).toBeNull();
    expect(await tile("Japan")).toHaveAttribute("href", "/opportunities?country=Japan&type=exchange");
    expect(screen.getByRole("link", { name: /All Exchange programs/ })).toHaveAttribute("href", "/opportunities?type=exchange");

    await userEvent.click(within(filters).getByRole("button", { name: /Everything/ }));
    expect(await tile("Germany")).toBeInTheDocument();
  });

  it("shows the first eight countries, then all of them on request", async () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ country: `Land ${i + 1}`, total: 1, types: { scholarship: 1 } }));
    show({ countries: many.map((d) => d.country), destinations: many });
    await tile("Land 1");
    expect(screen.queryByRole("heading", { name: "Land 9" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Show all 10 countries" }));
    expect(await tile("Land 10")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show fewer countries" })).toHaveAttribute("aria-expanded", "true");
  });

  it("adds treatment, travel and other services, and links to that service for the country", async () => {
    show({ countries: ["Germany", "Japan", "Atlantis"], destinations }, [
      { country: "Thailand", total: 3, services: { medical: 1, travel: 2 } },
      { country: "Japan", total: 1, services: { jobs: 1 } },
    ]);
    // A country with only service options leads to its biggest service
    expect(await tile("Thailand")).toHaveAttribute("href", "/services/travel?country=Thailand");
    expect(await tile("Japan")).toHaveAttribute("href", "/destinations/Japan"); // it has opportunities too
    expect(within(await tile("Japan")).getByText("4 options")).toBeInTheDocument();

    const filters = screen.getByRole("group", { name: "Show countries with" });
    await userEvent.click(within(filters).getByRole("button", { name: /Medical/ }));
    expect(screen.queryByRole("heading", { name: "Germany" })).toBeNull();
    expect(await tile("Thailand")).toHaveAttribute("href", "/services/medical?country=Thailand");
    expect(screen.getByRole("link", { name: /All Medical/ })).toHaveAttribute("href", "/services/medical");
  });

  it("still works with a backend that only sends country names", async () => {
    show({ countries: ["Germany"] });
    expect(await tile("Germany")).toHaveAttribute("href", "/destinations/Germany");
  });
});
