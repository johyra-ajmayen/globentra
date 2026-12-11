// Admin -> Support tickets (Phase 5): the queue, opening a ticket, replying (with "send and
// close"), closing, and refusing a wrong file type before sending.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, admin, supportTicket } from "../../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);
const withUser = (t) => ({ ...t, user: { _id: "u1", fullName: "Amina Rahman", email: "amina@test.local" } });

describe("Admin support tickets", () => {
  it("shows the queue and opens a ticket with the student, the linked order and the attachment", async () => {
    const user = userEvent.setup();
    await renderApp("/admin/support", admin);
    expect(screen.getByRole("heading", { level: 1, name: "Support tickets" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Waiting for us\s*\(1\)/ })).toHaveAttribute("aria-pressed", "true");
    await user.click(screen.getByRole("button", { name: /#1001 · Payment went through/ }));

    const detail = await screen.findByRole("region", { name: /#1001/ });
    expect(within(detail).getByRole("link", { name: "amina@test.local" })).toHaveAttribute("href", "mailto:amina@test.local");
    expect(within(detail).getByText("Document Check: My SOP")).toBeInTheDocument();
    expect(within(detail).getByText("I paid with bKash an hour ago.")).toBeInTheDocument();
    expect(within(detail).getByRole("button", { name: /receipt\.png/ })).toBeInTheDocument();
  }, 20000);

  it("replies and closes in one step: the reply is sent as a form", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/support?ticket=st1", admin, {
      routes: { "POST /admin/support/st1/messages": { status: 201, body: { ticket: withUser({ ...supportTicket, status: "closed" }) } } },
    });
    await user.type(await screen.findByLabelText("Reply to the student"), "We found your payment.");
    await user.click(screen.getByRole("button", { name: "Send and close" }));
    expect(await screen.findByText("Reply sent and ticket closed. The student was emailed.")).toBeInTheDocument();
    const form = sent(fake, "POST", "/admin/support/st1/messages")[0].body;
    expect(form.get("body")).toBe("We found your payment.");
    expect(form.get("close")).toBe("true");
    expect(screen.getByRole("button", { name: "Reopen" })).toBeInTheDocument();
  }, 20000);

  it("closes a ticket, and refuses a file that isn't a picture or PDF", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const fake = await renderApp("/admin/support?ticket=st1", admin, {
      routes: { "PATCH /admin/support/st1": ({ body }) => ({ body: { ticket: withUser({ ...supportTicket, status: body.status }) } }) },
    });
    await user.click(await screen.findByRole("button", { name: "Close ticket" }));
    expect(await screen.findByText("Ticket closed. The student was told.")).toBeInTheDocument();
    expect(sent(fake, "PATCH", "/admin/support/st1")[0].body).toEqual({ status: "closed" });

    await user.type(screen.getByLabelText("Reply to the student"), "See attached.");
    await user.upload(screen.getByLabelText(/Attach a picture or PDF/), new File(["x"], "notes.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }));
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    expect(await screen.findByText("Only pictures (JPG, PNG, WebP) and PDF files can be attached.")).toBeInTheDocument();
    expect(sent(fake, "POST", "/admin/support/st1/messages")).toHaveLength(0);
  }, 20000);
});
