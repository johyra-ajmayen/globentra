// Admin -> Email: how emails are sent (Gmail or test mode), a test email, the emails recently sent, and the inbox while no email service is connected.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminDevInbox from "./AdminDevInbox";
import { fakeBackend, renderWithRoutes } from "../../test/utils";

const gmailStatus = {
  provider: "gmail", providerName: "Gmail", real: true, dailyLimit: 500, retiredProvider: null,
  from: { name: "GLOBENTRA", email: "globentra.team@gmail.example" }, devInbox: false, adminEmail: "admin@globentra.example",
  recent: [
    { id: "d2", to: "amina@example.org", subject: "Reset your GLOBENTRA password", type: "reset-password", ok: true, at: "2026-12-05T10:05:00Z" },
    { id: "d1", to: "admin@globentra.example", subject: "GLOBENTRA test email", type: "test", ok: false, error: "Gmail refused the email (403): Daily user sending limit exceeded.", at: "2026-12-05T10:00:00Z" },
  ],
};

describe("Admin -> Email", () => {
  it("with Gmail: shows the sender and daily limit, sends a test email, and has no test inbox", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /admin/email/status": { body: gmailStatus },
      "POST /admin/email/test": { body: { message: "Test email sent to admin@globentra.example. Check that inbox (and the spam folder)." } },
    });
    renderWithRoutes(<AdminDevInbox />);
    expect(await screen.findByRole("heading", { name: "Real emails are sent through Gmail" })).toBeInTheDocument();
    expect(screen.getByText("GLOBENTRA <globentra.team@gmail.example>")).toBeInTheDocument();
    expect(screen.getByText(/about 500 emails a day/)).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Test inbox" })).not.toBeInTheDocument();
    expect(fake.calls.some((c) => c.path === "/admin/dev/emails")).toBe(false); // not even asked for

    await user.click(screen.getByRole("button", { name: "Send me a test email" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Test email sent to admin@globentra.example");
    // The status (and its "Recently sent" list) is asked for again after the test email.
    expect(fake.calls.filter((c) => c.path === "/admin/email/status").length).toBeGreaterThanOrEqual(2);
  });

  it("with Gmail: lists the emails recently sent, with Gmail's reason for any that failed", async () => {
    fakeBackend({ "GET /admin/email/status": { body: gmailStatus } });
    renderWithRoutes(<AdminDevInbox />);
    expect(await screen.findByRole("heading", { name: "Recently sent" })).toBeInTheDocument();
    expect(screen.getByText("Reset your GLOBENTRA password")).toBeInTheDocument();
    expect(screen.getByText(/To amina@example.org/)).toHaveTextContent("reset-password");
    expect(screen.getByLabelText("Sent")).toBeInTheDocument();
    expect(screen.getByLabelText("Not sent")).toBeInTheDocument();
    expect(screen.getByText(/Daily user sending limit exceeded/)).toBeInTheDocument();
  });

  it("shows Google's reason when the test email is refused", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /admin/email/status": { body: { ...gmailStatus, recent: [] } },
      "POST /admin/email/test": { status: 502, body: { message: "The test email could not be sent. Google refused the Gmail sign-in (400 invalid_grant)." } },
    });
    renderWithRoutes(<AdminDevInbox />);
    expect(await screen.findByText(/No emails sent since the server started/)).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Send me a test email" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("invalid_grant");
  });

  it("with an old EMAIL_PROVIDER setting: warns that nothing is sent and says how to fix it", async () => {
    fakeBackend({
      "GET /admin/email/status": { body: { provider: "mock", real: false, from: null, devInbox: false, retiredProvider: "brevo", recent: [], adminEmail: "admin@globentra.example" } },
    });
    renderWithRoutes(<AdminDevInbox />);
    expect(await screen.findByRole("alert")).toHaveTextContent("EMAIL_PROVIDER=brevo, which GLOBENTRA no longer uses");
    expect(screen.getByRole("alert")).toHaveTextContent("Set EMAIL_PROVIDER=gmail");
    expect(screen.queryByRole("heading", { name: "Recently sent" })).not.toBeInTheDocument();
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
