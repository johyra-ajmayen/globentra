// Homepage destination tiles: real photos where we have them, the illustration otherwise.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import Destinations from "./Destinations";
import { HomepageProvider } from "../../context/HomepageProvider";
import { fakeBackend, renderWithRouter } from "../../test/utils";

describe("Destinations", () => {
  it("shows a photo behind countries we have one for", async () => {
    fakeBackend({
      "GET /homepage": { body: { published: false, homepage: null } },
      "GET /opportunities/filters": { body: { countries: ["Germany", "Atlantis"] } },
    });
    renderWithRouter(<HomepageProvider><Destinations /></HomepageProvider>);
    const germany = (await screen.findByRole("heading", { name: "Germany" })).closest("a");
    const atlantis = screen.getByRole("heading", { name: "Atlantis" }).closest("a");
    expect(germany.querySelector("img")).toHaveAttribute("src", "/images/places/germany.webp");
    expect(germany.querySelector("img")).toHaveAttribute("alt", "");
    expect(atlantis.querySelector("img")).toBeNull(); // the illustrated tile instead
    expect(germany).toHaveAttribute("href", "/destinations/Germany"); // the country guide
  });
});
