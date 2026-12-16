// Automated accessibility checks (WCAG 2.1 A/AA + best practices, via axe-core) for the main pages,
// drawn as the REAL app (providers, routes, navbar, footer) with a fake backend (see test/app.jsx).
// Colour contrast cannot be measured in this simulated browser: check it in a real browser.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { admin, renderApp, serviceOptions, student } from "./test/app";
import { findA11yProblems } from "./test/a11y";

async function expectAccessible(route, who) {
  await renderApp(route, who);
  const problems = await findA11yProblems(document.body);
  expect(problems, `Accessibility problems on ${route}:\n${problems.join("\n")}`).toEqual([]);
}

const PAGES = [
  ["/", null], ["/login", null], ["/register", null], ["/opportunities", null], ["/destinations", null], ["/opportunities/o1", null],
  ["/document-templates", null], ["/guidance", null], ["/cost-planner", null], ["/cost-planner?country=Germany", student], ["/pricing", null], ["/about", null], ["/contact", null], ["/services", null], ["/services/medical", null], ["/privacy", null], ["/terms", null], ["/refund-policy", null], ["/photo-credits", null], ["/community", null], ["/community/cp1", null], ["/forgot-password", null],
  [`/reset-password?token=${"a".repeat(64)}`, null], ["/verify-email?token=bad", null], ["/confirm-email-change?token=bad", null],
  ["/dashboard", student], ["/recommendations", student], ["/applications", student], ["/applications/ap1/after-offer", student], ["/document-studio", student],
  ["/document-studio?tab=requests", student], ["/saved", student], ["/alerts", student], ["/consultations", student], ["/enquiries", student], ["/enquiries/TRV-1002", student], ["/interview-practice", student], ["/interview-practice?country=Germany", student], ["/support", student], ["/support/new", student], ["/support/st1", student],
  ["/opportunities?country=Germany&degree=master", student], ["/orders", student], ["/checkout/o1", student], ["/orders/o2/receipt", student],
  ["/assistant", student], ["/notifications", student], ["/settings", student], ["/community?tab=mine", student], ["/community/new?kind=story", student], ["/community/cp1", student],
  ["/admin", admin], ["/admin/users", admin], ["/admin/orders", admin], ["/admin/pricing", admin],
  ["/admin/activity", admin], ["/admin/messages", admin], ["/admin/site-info", admin], ["/admin/community", admin], ["/admin/consultations", admin], ["/admin/interview-questions", admin], ["/admin/support", admin], ["/admin/support?ticket=st1", admin], ["/admin/ai", admin], ["/admin/service-waitlist", admin], ["/admin/service-waitlist?case=wl1", admin], ["/admin/service-options", admin],
  ["/admin/opportunities", admin], ["/admin/opportunities/o1", admin], ["/admin/dev-inbox", admin],
];

describe("accessibility (axe, WCAG 2.1 A/AA)", () => {
  for (const [route, who] of PAGES) {
    const label = who ? `${route} (${who.role})` : `${route} (visitor)`;
    it(label, async () => expectAccessible(route, who), 20000);
  }
});

// Dialogs and menus only exist after a click, so they are opened first, then checked.
describe("accessibility of opened dialogs and menus", () => {
  const check = async (label) => {
    const problems = await findA11yProblems(document.body);
    expect(problems, `Accessibility problems (${label}):\n${problems.join("\n")}`).toEqual([]);
  };

  it("Templates: the details and preview window", async () => {
    const user = userEvent.setup();
    await renderApp("/document-templates");
    await user.click(await screen.findByRole("button", { name: /Details & preview: Academic CV Template/ }));
    await screen.findByRole("dialog", { name: "Academic CV Template" });
    await check("template details");
  }, 20000);

  it("a service page with its options, after choosing one to ask about", async () => {
    const user = userEvent.setup();
    await renderApp("/services/medical", null, { routes: { "GET /services/options": { body: { options: serviceOptions } } } });
    await user.click(await screen.findByRole("button", { name: "Ask about this: Online second opinion" }));
    await screen.findByText("About: Online second opinion");
    await check("service options");
  }, 20000);

  it("Document Studio: the new request dialog", async () => {
    const user = userEvent.setup();
    await renderApp("/document-studio", student);
    await user.click(screen.getByRole("button", { name: /New request/ }));
    await screen.findByLabelText(/Request title/);
    await check("new request dialog");
  }, 20000);

  it("the notification panel", async () => {
    const user = userEvent.setup();
    await renderApp("/dashboard", student);
    await user.click(screen.getByRole("button", { name: /Notifications, 1 unread/ }));
    await screen.findByText("See all notifications");
    await check("notification panel");
  }, 20000);

  it("My Applications: an expanded card and the 'add application' dialog", async () => {
    const user = userEvent.setup();
    await renderApp("/applications", student);
    await user.click(screen.getByRole("button", { name: "Show details" }));
    await screen.findByLabelText("New checklist item");
    await check("expanded application");
    await user.click(screen.getByRole("button", { name: /Add application/ }));
    await screen.findByLabelText(/Programme or scholarship/);
    await check("add application dialog");
  }, 20000);

  it("Settings: the delete-account dialog", async () => {
    const user = userEvent.setup();
    await renderApp("/settings", student);
    await user.click(screen.getByRole("button", { name: "Delete account" }));
    await screen.findByLabelText("Type DELETE to confirm");
    await check("delete account dialog");
  }, 20000);

  it("the mobile menu", async () => {
    const user = userEvent.setup();
    await renderApp("/opportunities", student);
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    await screen.findByText(/Signed in as/);
    await check("mobile menu");
  }, 20000);

  it("Admin: the document review window", async () => {
    const user = userEvent.setup();
    await renderApp("/admin/documents?tab=requests", admin);
    await user.click(await screen.findByRole("button", { name: /Review/ }));
    await screen.findByLabelText("Review status");
    await check("admin review window");
  }, 20000);
});
