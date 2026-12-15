// Settings: the banner shows who is signed in; quick links jump to each section.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, student } from "../test/app";

describe("Settings", () => {
  it("shows the person in the banner and links to every section", async () => {
    await renderApp("/settings", student);
    expect(await screen.findByRole("heading", { level: 1, name: "Profile & settings" })).toBeInTheDocument();
    expect(screen.getByText(`${student.fullName} · ${student.email}`)).toBeInTheDocument();
    expect(screen.getByText("Member")).toBeInTheDocument();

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

  it("saves the services the person needs; without Study abroad the study profile is hidden", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/settings", { ...student, serviceInterests: ["jobs"] }, {
      routes: { "PUT /account/interests": ({ body }) => ({ body: { user: { ...student, serviceInterests: body.interests } } }) },
    });
    const section = (await screen.findByRole("heading", { name: "Services you need" })).closest("section");
    expect(within(section).getByRole("checkbox", { name: "Overseas jobs" })).toBeChecked();
    expect(document.getElementById("study-profile")).toBeNull();

    await user.click(within(section).getByRole("checkbox", { name: "Study abroad" }));
    await user.click(within(section).getByRole("button", { name: "Save" }));
    expect(fake.calls.find((c) => c.path === "/account/interests").body).toEqual({ interests: ["study", "jobs"] });
    expect(await within(section).findByText(/Your dashboard now shows these services first/)).toBeInTheDocument();
    // Now that study is chosen, the study profile appears.
    expect(await screen.findByRole("heading", { name: "Study profile" })).toBeInTheDocument();
  });
});
