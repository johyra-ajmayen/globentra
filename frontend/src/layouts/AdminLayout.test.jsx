// Admin sidebar: an admin reaches their profile and settings (password, two-step sign-in) and can
// log out without leaving the admin area first.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import { renderApp, admin } from "../test/app";

describe("admin sidebar", () => {
  it("links to Profile & settings and has Log out", async () => {
    await renderApp("/admin", admin);
    const links = await screen.findAllByRole("link", { name: "Profile & settings" });
    expect(links[0]).toHaveAttribute("href", "/settings");
    expect(screen.getAllByRole("button", { name: "Log out" }).length).toBeGreaterThan(0);
  }, 20000);
});
