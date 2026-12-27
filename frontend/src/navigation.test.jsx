// Page titles (WCAG 2.4.2), screen-reader page announcements, and focus after moving to a new page.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { admin, renderApp, student, waitForPage } from "./test/app";
import { findA11yProblems } from "./test/a11y";
import { fullTitle, HOME_TITLE, pageNameFor } from "./lib/pageTitles";

describe("page names", () => {
  it("knows a name for every main page, and admin pages say so", () => {
    expect(pageNameFor("/")).toBe(null);
    expect(pageNameFor("/opportunities")).toBe("Explore opportunities");
    expect(pageNameFor("/opportunities/abc123")).toBe("Opportunity");
    expect(pageNameFor("/checkout/xyz")).toBe("Checkout");
    expect(pageNameFor("/admin/opportunities/new")).toBe("Admin · New opportunity");
    expect(pageNameFor("/admin/opportunities/abc/edit")).toBe("Admin · Edit opportunity");
    expect(pageNameFor("/admin/something-new")).toBe("Admin");
    expect(pageNameFor("/no-such-page")).toBe("Page not found");
  });

  it("builds full titles with the site name; the homepage keeps the brand title", () => {
    expect(fullTitle("Sign in")).toBe("Sign in · GLOBENTRA");
    expect(fullTitle(null)).toBe(HOME_TITLE);
  });
});

describe("titles on real pages", () => {
  const cases = [
    ["/", null, HOME_TITLE],
    ["/login", null, "Sign in · GLOBENTRA"],
    ["/opportunities", null, "Explore opportunities · GLOBENTRA"],
    ["/dashboard", student, "My dashboard · GLOBENTRA"],
    ["/settings", student, "Profile & settings · GLOBENTRA"],
    ["/alerts", student, "Search alerts · GLOBENTRA"],
    ["/admin/activity", admin, "Admin · Activity log · GLOBENTRA"],
  ];
  for (const [route, who, title] of cases) {
    it(`${route} -> "${title}"`, async () => {
      await renderApp(route, who);
      await waitFor(() => expect(document.title).toBe(title));
    }, 20000);
  }

  it("an opportunity page uses the opportunity's own name once it loads", async () => {
    await renderApp("/opportunities/o1", null);
    await waitFor(() => expect(document.title).toBe("DAAD Master Scholarship · GLOBENTRA"));
  }, 20000);
});

describe("moving to another page", () => {
  it("announces the new page, moves focus to its content, and stays accessible", async () => {
    const user = userEvent.setup();
    await renderApp("/opportunities", student);
    expect(screen.getByTestId("route-announcer")).toHaveTextContent(""); // nothing on first load

    const nav = screen.getByRole("navigation", { name: "Main" });
    await user.click(within(nav).getByRole("link", { name: "Free Templates" }));
    await waitForPage();

    await waitFor(() => expect(document.title).toBe("Free templates · GLOBENTRA"));
    expect(screen.getByTestId("route-announcer")).toHaveTextContent("Free templates page");
    await waitFor(() => expect(document.activeElement).toBe(document.getElementById("main-content")));

    const problems = await findA11yProblems(document.body);
    expect(problems, problems.join("\n")).toEqual([]);
  }, 20000);

  it("changing filters on the same page does NOT announce or move focus", async () => {
    const user = userEvent.setup();
    await renderApp("/opportunities", student);
    const sort = screen.getByLabelText("Sort by");
    await user.selectOptions(sort, "deadline");
    await waitForPage();
    expect(screen.getByTestId("route-announcer")).toHaveTextContent("");
    expect(document.activeElement).toBe(sort);
  }, 20000);
});

describe("menus (Phase 1, task 9)", () => {
  it("the top bar has no separate AI link: the chat head is the one way in", async () => {
    await renderApp("/opportunities", student);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(within(nav).queryByRole("link", { name: /AI Assistant|AI Guide/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Open GLOBENTRA AI Assistant/ })).toBeInTheDocument();
  }, 20000);

  it("the user menu groups its links: study plan, documents & payments, account", async () => {
    const user = userEvent.setup();
    await renderApp("/opportunities", student);
    await user.click(screen.getByRole("button", { name: /Amina/ }));
    const menu = screen.getByRole("menu");
    const groups = within(menu).getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("aria-labelledby") && document.getElementById(g.getAttribute("aria-labelledby")).textContent))
      .toEqual(["Your study plan", "Documents & payments", "Account"]);
    const names = (g) => within(g).getAllByRole("menuitem").map((i) => i.textContent.trim());
    expect(names(groups[0])).toEqual(["My Dashboard", "My enquiries", "Recommended for you", "My Applications", "Saved Opportunities", "Search Alerts", "Book a consultation", "Cost planner", "Interview practice"]);
    expect(names(groups[1])).toEqual(["Document Studio", "Payments & receipts"]);
    expect(names(groups[2])).toEqual(["Profile & Settings", "Help & support"]);
  }, 20000);

  it("Document Studio opens on the person's requests; templates are a tab there and a free page for everyone", async () => {
    await renderApp("/document-studio", student);
    expect(screen.getByRole("tab", { name: "My requests" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Start from a template" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByText(/Only need a template\? Free Templates are open to everyone\./)).toBeInTheDocument();
  }, 20000);
});

describe("the top bar's free-help button", () => {
  it("visitors see Services first and a Free help button to the enquiry form, also first in the phone menu", async () => {
    const user = userEvent.setup();
    await renderApp("/opportunities", null);
    let nav = screen.getByRole("navigation", { name: "Main" });
    const links = within(nav).getAllByRole("link").map((a) => a.textContent.trim());
    expect(links.indexOf("Services")).toBeLessThan(links.indexOf("Explore Opportunities")); // all six services before study
    expect(within(nav).getByRole("link", { name: "Free help" })).toHaveAttribute("href", "/services#ask");

    // On phones it is the first thing in the menu.
    await user.click(within(nav).getByRole("button", { name: "Open menu" }));
    const menu = document.getElementById("mobile-menu");
    expect(within(menu).getAllByRole("link")[0]).toHaveTextContent("Free help");
  }, 20000);

  it("a signed-in member has it too", async () => {
    await renderApp("/dashboard", student);
    expect(within(screen.getByRole("navigation", { name: "Main" })).getByRole("link", { name: "Free help" })).toHaveAttribute("href", "/services#ask");
  }, 20000);

  it("an admin does not see it", async () => {
    await renderApp("/settings", admin);
    await waitFor(() => expect(document.title).toBe("Profile & settings · GLOBENTRA"));
    expect(within(screen.getByRole("navigation", { name: "Main" })).queryByRole("link", { name: "Free help" })).not.toBeInTheDocument();
  }, 20000);
});
