// The Contact page (Module 31): real details from the admin, and a working message form.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ContactPage from "./ContactPage";
import LegalPage from "./LegalPage";
import { fakeBackend, renderWithRoutes } from "../test/utils";
import { renderApp, student } from "../test/app";

const INFO = {
  operatorName: "GLOBENTRA Education Services", email: "support@globentra.example", phone: "+880 1700-000000",
  address: "House 1, Road 2, Dhaka", officeHours: "Sun–Thu, 10am–6pm", tradeLicense: "TRAD/DSCC/123", facebookUrl: "https://facebook.com/globentra", linkedinUrl: "",
};
const EMPTY = Object.fromEntries(Object.keys(INFO).map((k) => [k, ""]));

describe("Contact page", () => {
  it("shows the business's details as working links", async () => {
    fakeBackend({ "GET /site-info": { body: { info: INFO, complete: true } } });
    renderWithRoutes(<ContactPage />, { route: "/contact", path: "/contact" });
    expect(await screen.findByRole("link", { name: "support@globentra.example" })).toHaveAttribute("href", "mailto:support@globentra.example");
    expect(screen.getByRole("link", { name: "+880 1700-000000" })).toHaveAttribute("href", "tel:+8801700000000");
    expect(screen.getByText("Trade licence: TRAD/DSCC/123")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Facebook" })).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("never shows made-up details: says they are coming and points to the form", async () => {
    fakeBackend({ "GET /site-info": { body: { info: EMPTY, complete: false } } });
    renderWithRoutes(<ContactPage />, { route: "/contact", path: "/contact" });
    expect(await screen.findByText(/Our email, phone and address are being added/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /@/ })).not.toBeInTheDocument();
  });

  it("sends a message (with the page's language, and the hidden trap field empty) and thanks the sender", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /site-info": { body: { info: INFO, complete: true } },
      "POST /contact": { status: 201, body: { message: "Thank you. Your message has reached our team, and we will reply by email." } },
    });
    renderWithRoutes(<ContactPage />, { route: "/contact", path: "/contact" });
    await user.type(await screen.findByLabelText("Your name"), "Amina Rahman");
    await user.type(screen.getByLabelText("Your email"), "amina@example.org");
    await user.type(screen.getByLabelText("Subject"), "SOP review time");
    await user.type(screen.getByLabelText("Message"), "How long does a review usually take?");
    await user.click(screen.getByRole("button", { name: "Send message" }));

    expect(await screen.findByRole("status")).toHaveTextContent("reached our team");
    const sent = fake.calls.find((c) => c.method === "POST").body;
    expect(sent).toEqual({ name: "Amina Rahman", email: "amina@example.org", subject: "SOP review time", message: "How long does a review usually take?", website: "", language: "en" });
  });

  it("shows the server's reason when a message is refused", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /site-info": { body: { info: INFO, complete: true } },
      "POST /contact": { status: 429, body: { message: "Too many messages from this address. Please try again in an hour." } },
    });
    renderWithRoutes(<ContactPage />, { route: "/contact", path: "/contact" });
    await user.click(await screen.findByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many messages");
  });

  it("a signed-in student's name and email are filled in for them", async () => {
    await renderApp("/contact", student);
    expect(await screen.findByLabelText("Your email")).toHaveValue(student.email);
    expect(screen.getByLabelText("Your name")).toHaveValue(student.fullName);
  });
});

describe("Policies", () => {
  it("the Refund Policy states the chosen rule and fills in the business's details", async () => {
    fakeBackend({ "GET /site-info": { body: { info: INFO, complete: true } } });
    renderWithRoutes(<LegalPage page="refund" />, { route: "/refund-policy", path: "/refund-policy" });
    expect(screen.getByRole("heading", { level: 1, name: "Refund Policy" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Before our team starts: full refund" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "After our team starts: no refund" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "If we cannot deliver: full refund" })).toBeInTheDocument();
    expect(await screen.findByText(/GLOBENTRA Education Services, House 1, Road 2, Dhaka\. Email support@globentra\.example, phone \+880 1700-000000\./)).toBeInTheDocument();
    expect(screen.queryByText(/\{(operator|email|phone|address)\}/)).not.toBeInTheDocument(); // nothing left unfilled
    const more = screen.getByRole("navigation", { name: "More policies" });
    expect(within(more).getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  });

  it("before the details are set, the policies point to the Contact page instead of inventing them", async () => {
    fakeBackend({ "GET /site-info": { body: { info: EMPTY, complete: false } } });
    renderWithRoutes(<LegalPage page="privacy" />, { route: "/privacy", path: "/privacy" });
    expect(await screen.findByText(/Our full contact details are being added/)).toBeInTheDocument();
    expect(screen.getByText(/write to the Contact page/)).toBeInTheDocument();
  });

  it("is shown in Bangla when the site is in Bangla", async () => {
    await renderApp("/terms", null, { lang: "bn" });
    expect(await screen.findByRole("heading", { level: 1, name: "সেবার শর্তাবলি" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "ডকুমেন্ট সেবা" })).toBeInTheDocument();
  });
});
