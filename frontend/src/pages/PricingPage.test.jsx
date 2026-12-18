// The public Pricing page: real prices from the server, "Free" when none is set.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import PricingPage from "./PricingPage";
import OrdersPage from "./OrdersPage";
import { fakeBackend, renderWithRoutes } from "../test/utils";
import { servicePackage } from "../test/app";

describe("PricingPage", () => {
  it("shows each service's price, the urgent surcharge, and Free for unpriced services", async () => {
    fakeBackend({ "GET /pricing": { body: { prices: [
      { serviceType: "check", amount: 500, urgentSurcharge: 0, currency: "BDT" },
      { serviceType: "correction", amount: 1500, urgentSurcharge: 300, currency: "BDT", description: "Line-by-line editing by our team." },
    ], testMode: false, checkout: "sslcommerz" } } });
    renderWithRoutes(<PricingPage />, { route: "/pricing", path: "/pricing" });

    expect(await screen.findByText("BDT 500")).toBeInTheDocument();
    expect(screen.getByText("BDT 1,500")).toBeInTheDocument();
    expect(screen.getByText("+ BDT 300 for urgent handling")).toBeInTheDocument();
    expect(screen.getByText("Line-by-line editing by our team.")).toBeInTheDocument();
    expect(screen.getByText("Free")).toBeInTheDocument(); // "make" has no price
    expect(screen.queryByRole("note")).not.toBeInTheDocument(); // live store: no test-mode label
    expect(screen.getByText(/SSLCommerz's secure page/)).toBeInTheDocument();
    // The ways to pay, as a list of names.
    const methods = within(screen.getByRole("list", { name: "Ways to pay" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(methods).toEqual(expect.arrayContaining(["bKash", "Nagad", "Rocket", "Visa", "Mastercard", "Internet banking"]));
    expect(screen.getByRole("link", { name: /Request this service: Make One/ })).toHaveAttribute("href", "/document-studio?service=make");
  });

  it("shows the service packages with their fixed price, each leading to its service page", async () => {
    fakeBackend({
      "GET /pricing": { body: { prices: [], testMode: false } },
      "GET /services/packages": { body: { packages: [servicePackage] } },
    });
    renderWithRoutes(<PricingPage />, { route: "/pricing", path: "/pricing" });
    const section = await screen.findByRole("region", { name: "Packages for travel, treatment, jobs and moving abroad" });
    const card = within(section).getByRole("article", { name: "Complete trip planner" });
    expect(card).toHaveTextContent("Travel and tourism");
    expect(card).toHaveTextContent("৳3,000");
    expect(within(card).getByRole("link", { name: "Choose the package Complete trip planner" })).toHaveAttribute("href", "/services/travel?package=pk1#ask");
  });

  it("explains a loading problem and can try again", async () => {
    fakeBackend({ "GET /pricing": { status: 500, body: { message: "Could not load prices" } } });
    renderWithRoutes(<PricingPage />, { route: "/pricing", path: "/pricing" });
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load prices");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("no \"Demo payments\" banner, even with the simulated (sandbox) checkout", async () => {
    fakeBackend({ "GET /pricing": { body: { prices: [{ serviceType: "check", amount: 500, urgentSurcharge: 0, currency: "BDT" }], testMode: true, checkout: "simulated" } } });
    renderWithRoutes(<PricingPage />, { route: "/pricing", path: "/pricing" });
    expect(await screen.findAllByText(/500/)).not.toHaveLength(0); // the price has loaded
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Ways to pay" })).not.toBeInTheDocument(); // simulated: no real methods
  });

  it("no banner with SSLCommerz's test store (a real gateway page, not the sandbox)", async () => {
    fakeBackend({ "GET /pricing": { body: { prices: [], testMode: true, checkout: "sslcommerz" } } });
    renderWithRoutes(<PricingPage />, { route: "/pricing", path: "/pricing" });
    expect(await screen.findAllByText("Free")).not.toHaveLength(0);
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  it("the Orders page has no demo banner either", async () => {
    fakeBackend({ "GET /orders": { body: { orders: [], testMode: true, checkout: "simulated" } } });
    renderWithRoutes(<OrdersPage />, { route: "/orders", path: "/orders" });
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });
});

describe("PricingPage offers", () => {
  const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();
  it("shows a running offer with its end date, and the offer price on the services it covers", async () => {
    fakeBackend({ "GET /pricing": { body: {
      prices: [
        { serviceType: "check", amount: 1000, urgentSurcharge: 0, currency: "BDT" },
        { serviceType: "make", amount: 4000, urgentSurcharge: 0, currency: "BDT" },
      ],
      offers: [{ _id: "o1", title: "Winter intake offer", description: "For the January intake", percentOff: 25, services: ["make"], startsAt: inDays(-1), endsAt: inDays(5.5) }],
      testMode: true, checkout: "simulated",
    } } });
    renderWithRoutes(<PricingPage />, { route: "/pricing", path: "/pricing" });

    const banner = (await screen.findByRole("heading", { name: "Winter intake offer" })).closest("li");
    expect(within(banner).getByText("For the January intake")).toBeInTheDocument();
    expect(within(banner).getByText(/^Ends /)).toBeInTheDocument();
    expect(within(banner).getByText("5 days left")).toBeInTheDocument();
    expect(within(banner).getByText("Make One (Drafting)")).toBeInTheDocument();

    const make = screen.getByRole("heading", { name: "Make One (Drafting)" }).closest("li");
    expect(within(make).getByText("Save 25%")).toBeInTheDocument();
    expect(within(make).getByText(/Usual price/).parentElement).toHaveTextContent("BDT 4,000");
    expect(within(make).getByText(/Offer price/).parentElement).toHaveTextContent("BDT 3,000");
    // Document Check is not in the offer: full price, no badge.
    const check = screen.getByRole("heading", { name: "Document Check" }).closest("li");
    expect(within(check).queryByText(/Save/)).not.toBeInTheDocument();
    expect(within(check).getByText("BDT 1,000")).toBeInTheDocument();
  });

  it("hides offers for services that are free", async () => {
    fakeBackend({ "GET /pricing": { body: {
      prices: [],
      offers: [{ _id: "o1", title: "Spring offer", percentOff: 10, services: ["check"], startsAt: inDays(-1), endsAt: inDays(3) }],
      testMode: true, checkout: "simulated",
    } } });
    renderWithRoutes(<PricingPage />, { route: "/pricing", path: "/pricing" });
    expect(await screen.findAllByText("Free")).toHaveLength(3);
    expect(screen.queryByText("Spring offer")).not.toBeInTheDocument();
  });
});
