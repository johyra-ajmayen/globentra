// Services beyond study abroad (Phase 6): the list (study abroad open, five upcoming), a service
// page that says honestly it is not open yet, and joining its waitlist.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, student } from "../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);

describe("Services", () => {
  it("lists study abroad as available now and the five other services as upcoming", async () => {
    await renderApp("/services");
    expect(await screen.findByRole("heading", { level: 1, name: "One place for going abroad" })).toBeInTheDocument();
    expect(screen.getByText("Available now")).toBeInTheDocument();
    expect(screen.getAllByText("Upcoming")).toHaveLength(5);
    for (const title of ["Medical treatment abroad", "Travel and tourism", "Overseas jobs", "Academic careers", "Relocation and family"]) {
      expect(screen.getByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: /See what's planned.*Medical treatment abroad/ })).toHaveAttribute("href", "/services/medical");
    expect(screen.getByRole("link", { name: /Explore opportunities/ })).toHaveAttribute("href", "/opportunities");
    // In the top bar for everyone.
    expect(screen.getAllByRole("link", { name: "Services" }).length).toBeGreaterThan(0);
  }, 20000);

  it("a service page says it is not open yet, lists what is planned, and a visitor joins the waitlist", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/services/medical", null, {
      routes: { "POST /services/interest": { status: 201, body: { message: "You're on the list." } } },
    });
    expect(await screen.findByRole("heading", { level: 1, name: "Medical treatment abroad" })).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("This service is not open yet.");
    const planned = screen.getByRole("region", { name: "What we're preparing" });
    expect(within(planned).getAllByRole("listitem")).toHaveLength(6);
    expect(document.title).toMatch(/Medical treatment abroad/);

    await user.type(screen.getByLabelText("Your name"), "Rahim Uddin");
    await user.type(screen.getByLabelText("Email"), "rahim@test.local");
    await user.type(screen.getByLabelText("Country you're interested in (optional)"), "India");
    await user.click(screen.getByRole("button", { name: "Join the waitlist" }));
    expect(await screen.findByText("You're on the list. We'll email rahim@test.local when this service opens.")).toBeInTheDocument();
    expect(sent(fake, "POST", "/services/interest")[0].body).toEqual({
      name: "Rahim Uddin", email: "rahim@test.local", phone: "", country: "India", message: "", website: "", service: "medical", language: "en",
    });
  }, 20000);

  it("signed-in people get their name and email filled in; errors are shown", async () => {
    const user = userEvent.setup();
    await renderApp("/services/jobs", student, {
      routes: { "POST /services/interest": { status: 400, body: { message: "Please enter a valid phone number" } } },
    });
    expect(await screen.findByLabelText("Email")).toHaveValue(student.email);
    expect(screen.getByLabelText("Your name")).toHaveValue(student.fullName);
    await user.click(screen.getByRole("button", { name: "Join the waitlist" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please enter a valid phone number");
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
    expect(screen.getByRole("button", { name: "অপেক্ষা-তালিকায় যোগ দিন" })).toBeInTheDocument();
  }, 20000);
});
