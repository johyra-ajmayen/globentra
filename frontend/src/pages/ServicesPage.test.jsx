// Services beyond study abroad (Phase 6): the list, a service page (what we help with, how it
// works, a "get ready" checklist, safety tip, questions) and asking for free help.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, student } from "../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);

describe("Services", () => {
  it("lists study abroad and the five other services, each with a way to ask for help", async () => {
    await renderApp("/services");
    expect(await screen.findByRole("heading", { level: 1, name: "Help for every step abroad" })).toBeInTheDocument();
    expect(screen.getAllByText("Free to ask").length).toBeGreaterThan(0);
    const how = screen.getByRole("region", { name: "How it works" });
    expect(within(how).getAllByRole("listitem")).toHaveLength(3);
    for (const title of ["Study abroad", "Medical treatment abroad", "Travel and tourism", "Overseas jobs", "Academic careers", "Relocation and family"]) {
      expect(screen.getByRole("heading", { level: 3, name: title })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Ask for free help: Medical treatment abroad" })).toHaveAttribute("href", "/services/medical#ask");
    expect(screen.getByRole("link", { name: /^Details\s*: Relocation and family$/ })).toHaveAttribute("href", "/services/relocation");
    expect(screen.getByRole("link", { name: /Explore opportunities/ })).toHaveAttribute("href", "/opportunities");
    expect(screen.getByRole("region", { name: "Our promise" })).toHaveTextContent("We never promise a guaranteed visa");
    // In the top bar for everyone.
    expect(screen.getAllByRole("link", { name: "Services" }).length).toBeGreaterThan(0);
  }, 20000);

  it("a service page explains the help, and a visitor asks for help by WhatsApp", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/services/medical", null, {
      routes: { "POST /services/interest": { status: 201, body: { message: "Thank you!" } } },
    });
    expect(await screen.findByRole("heading", { level: 1, name: "Medical treatment abroad" })).toBeInTheDocument();
    expect(document.title).toMatch(/Medical treatment abroad/);
    expect(within(screen.getByRole("region", { name: "What we help with" })).getAllByRole("listitem")).toHaveLength(6);
    expect(screen.getByRole("region", { name: "Stay safe" })).toHaveTextContent("call 999");
    expect(screen.getByText("Can you guarantee an appointment or a medical visa?")).toBeInTheDocument();

    // The "get ready" checklist counts what is ticked (nothing is saved).
    const ready = screen.getByRole("region", { name: "Get ready" });
    expect(within(ready).getByText("0 of 5 ready")).toBeInTheDocument();
    await user.click(within(ready).getByRole("checkbox", { name: "Recent medical reports and test results" }));
    expect(within(ready).getByText("1 of 5 ready")).toBeInTheDocument();

    const form = screen.getByRole("region", { name: "Ask for free help" });
    await user.type(within(form).getByLabelText("What do you need?"), "Knee surgery for my father");
    await user.type(within(form).getByLabelText("Your name"), "Rahim Uddin");
    await user.type(within(form).getByLabelText("Your email"), "rahim@test.local");
    await user.click(within(form).getByRole("radio", { name: "WhatsApp" }));
    expect(within(form).getByLabelText("Phone or WhatsApp number")).toBeRequired(); // no "(optional)" now
    await user.type(within(form).getByLabelText("Phone or WhatsApp number"), "+880 1700-000000");
    await user.type(within(form).getByLabelText("Country you're interested in (optional)"), "India");
    await user.click(within(form).getByRole("button", { name: "Send my request" }));

    expect(await screen.findByText("Request sent!")).toBeInTheDocument();
    expect(screen.getByText("Thank you. We'll reply within 2 working days by WhatsApp. We've also sent a confirmation to rahim@test.local.")).toBeInTheDocument();
    expect(sent(fake, "POST", "/services/interest")[0].body).toEqual({
      name: "Rahim Uddin", email: "rahim@test.local", phone: "+880 1700-000000", contactBy: "whatsapp", country: "India",
      message: "Knee surgery for my father", website: "", service: "medical", language: "en",
    });
  }, 20000);

  it("signed-in people get their name and email filled in; errors are shown", async () => {
    const user = userEvent.setup();
    await renderApp("/services/jobs", student, {
      routes: { "POST /services/interest": { status: 400, body: { message: "Please tell us in a few words what you need" } } },
    });
    expect(await screen.findByLabelText("Your email")).toHaveValue(student.email);
    expect(screen.getByLabelText("Your name")).toHaveValue(student.fullName);
    expect(screen.getByLabelText("Phone or WhatsApp number (optional)")).not.toBeRequired(); // email is the default
    await user.click(screen.getByRole("button", { name: "Send my request" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please tell us in a few words what you need");
  }, 20000);

  it("the academic page points to fellowships already on GLOBENTRA", async () => {
    await renderApp("/services/academic");
    expect(await screen.findByRole("link", { name: "Browse fellowships" })).toHaveAttribute("href", "/opportunities?type=fellowship");
  }, 20000);

  it("an unknown service says so", async () => {
    await renderApp("/services/spaceflight");
    expect(await screen.findByRole("heading", { name: "This service doesn't exist." })).toBeInTheDocument();
  }, 20000);

  it("is in Bangla too", async () => {
    await renderApp("/services/travel", null, { lang: "bn" });
    expect(await screen.findByRole("heading", { level: 1, name: "ভ্রমণ ও পর্যটন" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "অনুরোধ পাঠান" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "নিরাপদ থাকুন" })).toBeInTheDocument();
  }, 20000);
});
