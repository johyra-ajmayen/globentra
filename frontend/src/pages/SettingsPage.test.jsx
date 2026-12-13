// Settings: the banner shows who is signed in; quick links jump to each section.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderApp, student } from "../test/app";

describe("Settings", () => {
  it("shows the person in the banner and links to every section", async () => {
    await renderApp("/settings", student);
    expect(await screen.findByRole("heading", { level: 1, name: "Profile & settings" })).toBeInTheDocument();
    expect(screen.getByText(`${student.fullName} · ${student.email}`)).toBeInTheDocument();
    expect(screen.getByText("Applicant")).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Go to a section" });
    const links = within(nav).getAllByRole("link");
    for (const link of links) {
      const id = link.getAttribute("href").slice(1);
      expect(document.getElementById(id), id).toBeInTheDocument();
    }
    expect(links.map((a) => a.getAttribute("href"))).toContain("#study-profile");
    // Two-step sign-in is for admins only.
    expect(within(nav).queryByRole("link", { name: /Two-step/ })).not.toBeInTheDocument();
  });
});
