// Homepage services section: an introduction and a card per service, linking to its page.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import Services from "./Services";
import { renderWithRouter } from "../../test/utils";

describe("Homepage services", () => {
  it("shows a card for each of the five services and a link to all of them", () => {
    renderWithRouter(<Services />);
    const section = screen.getByRole("region", { name: "Help for every step abroad" });
    expect(within(section).getByRole("link", { name: /See all services/ })).toHaveAttribute("href", "/services");
    const cards = [
      ["Medical treatment abroad", "/services/medical"],
      ["Travel and tourism", "/services/travel"],
      ["Overseas jobs", "/services/jobs"],
      ["Academic careers", "/services/academic"],
      ["Relocation and family", "/services/relocation"],
    ];
    for (const [title, href] of cards) {
      expect(within(section).getByRole("heading", { level: 3, name: title }).closest("a")).toHaveAttribute("href", href);
    }
    // The pictures are decoration only.
    for (const svg of section.querySelectorAll("svg")) expect(svg).toHaveAttribute("aria-hidden", "true");
  });
});
