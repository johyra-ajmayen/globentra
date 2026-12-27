// Help & support page (Phase 5): my tickets, opening a ticket (linked to an order, prefilled
// from a link, file checked before sending), reading the conversation, replying, closing, Bangla.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, student, supportTicket } from "../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);

describe("Help & support", () => {
  it("lists my tickets with their status", async () => {
    await renderApp("/support", student);
    expect(screen.getByRole("heading", { level: 1, name: "Help and support" })).toBeInTheDocument();
    const row = (await screen.findByText("Payment went through but order still pending")).closest("a");
    expect(row).toHaveAttribute("href", "/support/st1");
    expect(within(row).getByText("Answered")).toBeInTheDocument();
    expect(within(row).getByText(/Ticket #1001 · Payments and receipts/)).toBeInTheDocument();
    // Other ways to get help: the guidance, a free consultation and the AI assistant.
    const ways = screen.getByRole("heading", { name: "Other ways to get help" }).closest("section");
    expect(within(ways).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/guidance", "/consultations", "/assistant"]);
  }, 20000);

  it("opens a ticket about an order, prefilled from a link; the form goes as multipart", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/support/new?category=payment&order=o1", student, {
      routes: { "POST /support/tickets": { status: 201, body: { ticket: { ...supportTicket, _id: "st1", status: "open", messages: [supportTicket.messages[0]] } } } },
    });
    expect(screen.getByLabelText("What is it about?")).toHaveValue("payment");
    expect(await screen.findByRole("option", { name: "Payment: Document Check: My SOP" })).toBeInTheDocument();
    expect(screen.getByLabelText("Which payment or request is it about? (optional)")).toHaveValue("order:o1");
    await user.type(screen.getByLabelText("Subject"), "Paid but pending");
    await user.type(screen.getByLabelText("Your message"), "I paid with bKash an hour ago.");
    await user.upload(screen.getByLabelText(/Attach a picture or PDF/), new File(["png"], "receipt.png", { type: "image/png" }));
    await user.click(screen.getByRole("button", { name: "Send ticket" }));

    // Goes to the new ticket, with a confirmation
    expect(await screen.findByText("Ticket #1001 sent. We'll reply here and by email.")).toBeInTheDocument();
    const form = sent(fake, "POST", "/support/tickets")[0].body;
    expect(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string"))).toEqual({
      subject: "Paid but pending", category: "payment", body: "I paid with bKash an hour ago.", linkKind: "order", linkId: "o1",
    });
    expect(form.get("file").name).toBe("receipt.png");
  }, 20000);

  it("refuses a file that is too large before sending", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/support/new", student);
    await user.selectOptions(screen.getByLabelText("What is it about?"), "technical");
    await user.type(screen.getByLabelText("Subject"), "Page won't load");
    await user.type(screen.getByLabelText("Your message"), "It stays white.");
    const big = new File(["x"], "screen.png", { type: "image/png" });
    Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
    await user.upload(screen.getByLabelText(/Attach a picture or PDF/), big);
    await user.click(screen.getByRole("button", { name: "Send ticket" }));
    expect(await screen.findByText("The file is too large (max 5 MB).")).toBeInTheDocument();
    expect(sent(fake, "POST", "/support/tickets")).toHaveLength(0);
  }, 20000);

  it("shows the conversation (the team as 'GLOBENTRA team'), sends a reply, and closes the ticket", async () => {
    const user = userEvent.setup();
    const replied = { ...supportTicket, status: "open", messages: [...supportTicket.messages, { _id: "m3", from: "student", authorName: "Amina Rahman", body: "Thank you!", createdAt: new Date().toISOString(), attachment: null }] };
    const fake = await renderApp("/support/st1", student, {
      routes: {
        "POST /support/tickets/st1/messages": { status: 201, body: { ticket: replied } },
        "POST /support/tickets/st1/close": { body: { ticket: { ...replied, status: "closed", closedAt: new Date().toISOString() } } },
      },
    });
    const conversation = await screen.findByRole("list", { name: "Conversation" });
    expect(within(conversation).getByText("GLOBENTRA team")).toBeInTheDocument();
    expect(within(conversation).getByText("We found your payment and marked the order as paid.")).toBeInTheDocument();
    expect(within(conversation).getByRole("button", { name: /receipt\.png/ })).toBeInTheDocument();
    expect(screen.getByText("About: Document Check: My SOP")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Your reply"), "Thank you!");
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    expect(await screen.findByText("Message sent.")).toBeInTheDocument();
    expect(sent(fake, "POST", "/support/tickets/st1/messages")[0].body.get("body")).toBe("Thank you!");
    expect(screen.getByText("Waiting for our team")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "My problem is solved" }));
    expect(await screen.findByText("Ticket closed. Thank you!")).toBeInTheDocument();
    expect(screen.getByText("This ticket is closed. Reply within 30 days to open it again.")).toBeInTheDocument();
  }, 20000);

  it("in Bangla", async () => {
    await renderApp("/support/st1", student, { lang: "bn" });
    expect(await screen.findByText("GLOBENTRA দল")).toBeInTheDocument();
    expect(screen.getByText("টিকিট #১০০১ · পেমেন্ট ও রসিদ")).toBeInTheDocument();
  }, 20000);
});
