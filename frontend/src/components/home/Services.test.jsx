// Homepage services section: all six services as equal cards, each linking to its page.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import Services from "./Services";
import { renderWithRouter } from "../../test/utils";

describe("Homepage services", () => {
  it("shows a card for each of the six services and a link to all of them", () => {
    renderWithRouter(<Services />);
    const section = screen.getByRole("region", { name: "What do you need help with?" });
    expect(within(section).getByRole("link", { name: /See all services/ })).toHaveAttribute("href", "/services");
    const cards = [
      ["Study abroad", "/opportunities"],
      ["Medical treatment abroad", "/services/medical"],
      ["Travel and tourism", "/services/travel"],
      ["Overseas jobs", "/services/jobs"],
      ["Academic careers", "/services/academic"],
      ["Relocation and family", "/services/relocation"],
    ];
    expect(within(section).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(cards.map(([title]) => title));
    for (const [title, href] of cards) {
      expect(within(section).getByRole("heading", { level: 3, name: title }).closest("a")).toHaveAttribute("href", href);
    }
    expect(section).toHaveTextContent("Asking is free");
    // The pictures are decoration only.
    for (const svg of section.querySelectorAll("svg")) expect(svg).toHaveAttribute("aria-hidden", "true");
  });
});
