// A new page starts at the top; a link to "#part" scrolls to that part once it appears.
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route, Link } from "react-router";
import ScrollManager from "./ScrollManager";

afterEach(() => vi.restoreAllMocks());

function renderAt(route) {
  render(
    <MemoryRouter initialEntries={[route]}>
      <ScrollManager />
      <Routes>
        <Route path="/a" element={<><Link to="/b">To B</Link><Link to="/b#form">To the form on B</Link></>} />
        <Route path="/b" element={<section id="form">Form</section>} />
      </Routes>
    </MemoryRouter>
  );
}

describe("ScrollManager", () => {
  it("opens a new page at the top", async () => {
    const user = userEvent.setup();
    const scrollTo = vi.spyOn(window, "scrollTo");
    renderAt("/a");
    expect(scrollTo).not.toHaveBeenCalled(); // the first load is left to the browser
    await user.click(screen.getByRole("link", { name: "To B" }));
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
  });

  it("scrolls to the part of the page a link points to", async () => {
    const user = userEvent.setup();
    const scrollIntoView = vi.spyOn(Element.prototype, "scrollIntoView");
    renderAt("/a");
    await user.click(screen.getByRole("link", { name: "To the form on B" }));
    await vi.waitFor(() => expect(scrollIntoView).toHaveBeenCalled());
    expect(scrollIntoView.mock.contexts[0].id).toBe("form");
  });
});
