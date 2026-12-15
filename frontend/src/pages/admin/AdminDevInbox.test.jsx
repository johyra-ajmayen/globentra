// Admin -> Email (Module 32): how emails are sent, a test email, and the inbox while no email service is connected.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminDevInbox from "./AdminDevInbox";
import { fakeBackend, renderWithRoutes } from "../../test/utils";

const brevoStatus = { provider: "brevo", providerName: "Brevo", real: true, from: { name: "GLOBENTRA", email: "support@globentra.example" }, devInbox: false, adminEmail: "admin@globentra.example" };

describe("Admin -> Email", () => {
  it("with Brevo: shows the sender, sends a test email, and has no test inbox", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /admin/email/status": { body: brevoStatus },
      "POST /admin/email/test": { body: { message: "Test email sent to admin@globentra.example. Check that inbox (and the spam folder)." } },
    });
    renderWithRoutes(<AdminDevInbox />);
    expect(await screen.findByRole("heading", { name: "Real emails are sent through Brevo" })).toBeInTheDocument();
    expect(screen.getByText("GLOBENTRA <support@globentra.example>")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Test inbox" })).not.toBeInTheDocument();
    expect(fake.calls.some((c) => c.path === "/admin/dev/emails")).toBe(false); // not even asked for

    await user.click(screen.getByRole("button", { name: "Send me a test email" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Test email sent to admin@globentra.example");
  });

  it("shows Brevo's reason when the test email is refused", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /admin/email/status": { body: brevoStatus },
      "POST /admin/email/test": { status: 502, body: { message: "The test email could not be sent. Brevo refused the email (401 unauthorized): Key not found" } },
    });
    renderWithRoutes(<AdminDevInbox />);
    await user.click(await screen.findByRole("button", { name: "Send me a test email" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Key not found");
  });

  it("with Mailjet: names Mailjet as the email service", async () => {
    fakeBackend({ "GET /admin/email/status": { body: { ...brevoStatus, provider: "mailjet", providerName: "Mailjet" } } });
    renderWithRoutes(<AdminDevInbox />);
    expect(await screen.findByRole("heading", { name: "Real emails are sent through Mailjet" })).toBeInTheDocument();
    expect(screen.getByText(/in your Mailjet account/)).toBeInTheDocument();
  });

  it("without an email service: says nothing is sent and lists the inbox", async () => {
    fakeBackend({
      "GET /admin/email/status": { body: { provider: "mock", real: false, from: null, devInbox: true, adminEmail: "admin@globentra.example" } },
      "GET /admin/dev/emails": { body: { emails: [{ id: "e1", to: "amina@example.org", subject: "Verify your email", text: "Hi", sentAt: "2026-12-05T10:00:00Z" }] } },
    });
    renderWithRoutes(<AdminDevInbox />);
    expect(await screen.findByRole("heading", { name: "Emails are not being sent yet" })).toBeInTheDocument();
    expect(await screen.findByText("Verify your email")).toBeInTheDocument();
  });

  it("in mock SMS mode: lists the admin phone codes too", async () => {
    fakeBackend({
      "GET /admin/email/status": { body: { provider: "mock", real: false, from: null, devInbox: true, smsInbox: true, adminEmail: "admin@globentra.example" } },
      "GET /admin/dev/emails": { body: { emails: [] } },
      "GET /admin/dev/sms": { body: { messages: [{ id: "s1", to: "+8801712345678", text: "GLOBENTRA: 123456 is your code", sentAt: "2026-12-05T10:00:00Z" }] } },
    });
    renderWithRoutes(<AdminDevInbox />);
    expect(await screen.findByRole("heading", { name: "SMS test inbox" })).toBeInTheDocument();
    expect(await screen.findByText("GLOBENTRA: 123456 is your code")).toBeInTheDocument();
  });
});
