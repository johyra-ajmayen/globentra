// Country guides (Phase 4): real counts that link into the explorer, and an honest empty state.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import CountryPage from "./CountryPage";
import { fakeBackend, renderWithRoutes } from "../test/utils";

const overview = {
  country: "Germany", total: 12, open: 9, fullyFunded: 4, bdConfirmed: 3,
  byType: [{ type: "scholarship", count: 6 }, { type: "university", count: 3 }],
  degreeLevels: { bachelor: 2, master: 7, phd: 3 },
  closingSoon: [{ _id: "o1", title: "DAAD EPOS", organization: "DAAD", deadline: "2026-12-20T00:00:00Z" }],
};
const render = (name = "Germany") => renderWithRoutes(<CountryPage />, { route: `/destinations/${name}`, path: "/destinations/:country" });

describe("Country page", () => {
  it("shows what is open there, linked to the explorer with the right filters", async () => {
    fakeBackend({ "GET /opportunities/countries/Germany": { body: overview } });
    render();
    expect(await screen.findByRole("heading", { level: 1, name: "Germany" })).toBeInTheDocument();
    expect(screen.getByText("9 opportunities in Germany are open on GLOBENTRA right now.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /4\s*Fully funded/ })).toHaveAttribute("href", "/opportunities?country=Germany&funding=fully-funded");
    expect(screen.getByRole("link", { name: /7\s*For master's students/ })).toHaveAttribute("href", "/opportunities?country=Germany&degree=master");
    expect(screen.getByRole("link", { name: /University\s*3/ })).toHaveAttribute("href", "/opportunities?country=Germany&type=university");
    expect(screen.getByRole("link", { name: /DAAD EPOS/ })).toHaveAttribute("href", "/opportunities/o1");
    expect(screen.getByRole("link", { name: "See all 12 in Germany" })).toHaveAttribute("href", "/opportunities?country=Germany");
  });

  it("a country without published listings says so instead of showing empty numbers", async () => {
    fakeBackend({ "GET /opportunities/countries/Atlantis": { status: 404, body: { message: "Country not found" } } });
    render("Atlantis");
    expect(await screen.findByRole("alert")).toHaveTextContent("GLOBENTRA has no published opportunities in Atlantis yet.");
  });
});
