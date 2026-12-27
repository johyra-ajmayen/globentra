// Admin -> Service requests: tabs per service with counts, views and search, and one request
// opened as a case (message, private note, status with a reason, estimate, delete).
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, admin, adminRoutes, enquiryCase } from "../../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);
const caseAnswer = (changes) => ({ body: { enquiry: { ...enquiryCase, ...changes }, admins: [{ _id: "a1", fullName: "Rahim Admin" }] } });

describe("Admin service requests", () => {
  it("lists open requests per service, with reference, status and overdue, and searches", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/service-waitlist", admin);
    expect(screen.getByRole("heading", { level: 1, name: "Service requests" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Medical treatment\s*\(1 open, 1 new\)/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Open" })).toHaveAttribute("aria-pressed", "true");
    const entry = screen.getByRole("listitem");
    expect(entry).toHaveTextContent("MED-1001");
    expect(within(entry).getByText("Rahim Uddin")).toBeInTheDocument();
    expect(entry).toHaveTextContent("About: Knee replacement in Chennai");
    expect(within(entry).getByText("Reply overdue")).toBeInTheDocument();
    expect(within(entry).getByText("New")).toBeInTheDocument();
    expect(within(entry).getByText("Reply by WhatsApp")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reply overdue" }));
    expect(fake.calls.some((c) => c.path === "/admin/service-waitlist" && c.url.includes("view=overdue"))).toBe(true);
    await user.type(screen.getByRole("searchbox", { name: "Search by reference, name or email" }), "MED-1001");
    await user.click(screen.getByRole("button", { name: "Search" }));
    expect(fake.calls.some((c) => c.path === "/admin/service-waitlist" && c.url.includes("q=MED-1001"))).toBe(true);
    await user.click(await screen.findByRole("button", { name: /Overseas jobs/ }));
    expect(fake.calls.some((c) => c.path === "/admin/service-waitlist" && c.url.includes("service=jobs"))).toBe(true);
  }, 20000);

  it("opens a case: details, conversation, private notes and history", async () => {
    const user = userEvent.setup();
    await renderApp("/admin/service-waitlist", admin);
    await user.click(await screen.findByRole("button", { name: "Open MED-1001 from Rahim Uddin" }));
    expect(await screen.findByRole("heading", { level: 1, name: "MED-1001 · Rahim Uddin" })).toBeInTheDocument();
    expect(screen.getByText("Visitor (no account): replies go by email")).toBeInTheDocument();
    expect(screen.getByText("Who needs care")).toBeInTheDocument();
    expect(screen.getByText("My father, 67")).toBeInTheDocument();
    expect(screen.getByText("Prefers Chennai")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Call" })).toHaveAttribute("href", "tel:+8801700000000");
    expect(screen.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", "https://wa.me/8801700000000");
    const history = screen.getByRole("region", { name: "History" });
    expect(within(history).getByText("New")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "All requests" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Service requests" })).toBeInTheDocument();
  }, 20000);

  it("sends a message with a file as a form, and shows files sent with messages", async () => {
    const user = userEvent.setup();
    const withFile = { ...enquiryCase, messages: [{ _id: "m1", from: "customer", body: "Here is the report.", createdAt: "2026-12-02T05:00:00Z", attachment: { fileName: "xray.pdf", fileSize: 120000, fileType: "application/pdf" } }] };
    const fake = await renderApp("/admin/service-waitlist?case=wl1", admin, {
      routes: {
        "GET /admin/service-waitlist/wl1": { body: { enquiry: withFile, admins: [] } },
        "POST /admin/service-waitlist/wl1/messages": caseAnswer({}),
      },
    });
    expect(screen.getByRole("button", { name: "xray.pdf (117 KB) Open the attachment" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("Message to the customer"), "Here is the checklist.");
    await user.upload(screen.getByLabelText(/Attach a picture or PDF/), new File(["%PDF"], "checklist.pdf", { type: "application/pdf" }));
    await user.click(screen.getByRole("button", { name: "Send message" }));
    const form = sent(fake, "POST", "/admin/service-waitlist/wl1/messages")[0].body;
    expect(form.get("body")).toBe("Here is the checklist.");
    expect(form.get("askCustomer")).toBe("false");
    expect(form.get("file").name).toBe("checklist.pdf");
    expect(await screen.findByText("Message sent to the customer.")).toBeInTheDocument();
  }, 20000);

  it("a ready reply fills the message in the customer's language; journey and checklist are shown", async () => {
    const user = userEvent.setup();
    const bangla = {
      ...enquiryCase, language: "bn", checklistDone: [1, 3],
      journey: { cancelled: false, steps: [
        { key: "received", state: "done", at: "2026-12-01T04:00:00Z", expected: null },
        { key: "reply", state: "current", at: null, expected: "2026-12-03T17:59:59Z" },
        { key: "options", state: "upcoming", at: null, expected: "2026-12-10T17:59:59Z" },
        { key: "decision", state: "upcoming", at: null, expected: null },
        { key: "work", state: "upcoming", at: null, expected: null },
        { key: "done", state: "upcoming", at: null, expected: null },
      ] },
    };
    const fake = await renderApp("/admin/service-waitlist?case=wl1", admin, {
      routes: {
        "GET /admin/service-waitlist/wl1": { body: { enquiry: bangla, admins: [] } },
        "POST /admin/service-waitlist/wl1/messages": caseAnswer({ status: "waiting-customer" }),
      },
    });
    const journey = await screen.findByRole("region", { name: "Customer's journey" });
    expect(within(journey).getAllByRole("listitem")[1]).toHaveAttribute("aria-current", "step");
    expect(journey).toHaveTextContent("Target:");
    const checklist = screen.getByRole("region", { name: "Customer's checklist" });
    expect(checklist).toHaveTextContent("2 of 5 ready");
    expect(checklist).toHaveTextContent("Recent medical reports and test results (ready)");

    await user.selectOptions(screen.getByLabelText("Ready replies"), "medical-reports");
    const box = screen.getByLabelText("Message to the customer");
    expect(box.value).toMatch(/^আসসালামু আলাইকুম Rahim, /); // Bangla, with the first name
    expect(screen.getByRole("checkbox", { name: /asks the customer for information/ })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Send message" }));
    const body = sent(fake, "POST", "/admin/service-waitlist/wl1/messages")[0].body;
    expect(body.askCustomer).toBe(true);
    expect(body.body).toContain("মেডিকেল রিপোর্ট");
  }, 20000);

  it("asks the customer a question, adds a note, changes the status with a reason", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/service-waitlist?case=wl1", admin, {
      routes: {
        "POST /admin/service-waitlist/wl1/messages": caseAnswer({ status: "waiting-customer" }),
        "POST /admin/service-waitlist/wl1/notes": caseAnswer({}),
        "PATCH /admin/service-waitlist/wl1": caseAnswer({ status: "under-review", nextStep: "We are checking hospitals." }),
      },
    });
    await user.type(screen.getByLabelText("Message to the customer"), "Could you share his latest X-ray report?");
    await user.click(screen.getByRole("checkbox", { name: /asks the customer for information/ }));
    await user.click(screen.getByRole("button", { name: "Send message" }));
    expect(sent(fake, "POST", "/admin/service-waitlist/wl1/messages")[0].body).toEqual({ body: "Could you share his latest X-ray report?", askCustomer: true });
    expect(await screen.findByText("Message sent to the customer.")).toBeInTheDocument();
    expect(screen.getByLabelText("Message to the customer")).toHaveValue("");

    await user.type(screen.getByLabelText("Add a note"), "Budget about 8 lakh");
    await user.click(screen.getByRole("button", { name: "Save note" }));
    expect(sent(fake, "POST", "/admin/service-waitlist/wl1/notes")[0].body).toEqual({ body: "Budget about 8 lakh" });

    await user.selectOptions(screen.getByLabelText("Status"), "under-review");
    await user.type(screen.getByLabelText("Reason (only the team sees it)"), "Report received by WhatsApp");
    await user.type(screen.getByLabelText("Next step for the customer"), "We are checking hospitals.");
    await user.selectOptions(screen.getByLabelText("Handled by"), "a1");
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(sent(fake, "PATCH", "/admin/service-waitlist/wl1")[0].body).toEqual({
      status: "under-review", reason: "Report received by WhatsApp", nextStep: "We are checking hospitals.", assignedTo: "a1",
    });
  }, 20000);

  it("sends an estimate in taka with what is and isn't included, and deletes after confirming", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/service-waitlist?case=wl1", admin, {
      routes: {
        "PUT /admin/service-waitlist/wl1/quote": caseAnswer({ status: "awaiting-decision", quote: { title: "Hospital shortlist", amount: 25000, kind: "estimate", includes: ["Shortlist"], excludes: ["Hospital bills"], status: "proposed" } }),
        "DELETE /admin/service-waitlist/wl1": { body: { message: "Deleted" } },
      },
    });
    await user.type(screen.getByLabelText("What it is for"), "Hospital shortlist");
    await user.type(screen.getByLabelText("Amount (৳, taka)"), "25000");
    await user.type(screen.getByLabelText("Includes (one per line)"), "Shortlist{Enter}Visa letter");
    await user.type(screen.getByLabelText("Not included (one per line)"), "Hospital bills");
    await user.click(screen.getByRole("button", { name: "Send estimate" }));
    expect(sent(fake, "PUT", "/admin/service-waitlist/wl1/quote")[0].body).toEqual({
      title: "Hospital shortlist", amount: 25000, kind: "estimate", includes: ["Shortlist", "Visa letter"], excludes: ["Hospital bills"], note: "", validUntil: null,
    });
    expect(await screen.findByText("Hospital shortlist: ৳25,000 (estimate)")).toBeInTheDocument();
    expect(screen.getByText("Waiting for the customer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Withdraw estimate" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete this request" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete this request?" });
    expect(dialog).toHaveTextContent("MED-1001 from Rahim Uddin (rahim@test.local) will be deleted");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(sent(fake, "DELETE", "/admin/service-waitlist/wl1")).toHaveLength(1);
    expect(await screen.findByRole("heading", { level: 1, name: "Service requests" })).toBeInTheDocument();
  }, 20000);

  it("checking staff work: an admin approves a waiting staff message, or returns it with a note", async () => {
    const user = userEvent.setup();
    const staffMessage = { _id: "m2", from: "team", author: { _id: "s1", fullName: "Nusrat Jahan", role: "staff" }, body: "We found two hospitals in Chennai.", createdAt: "2026-12-11T08:00:00Z", review: "waiting" };
    const waiting = { ...enquiryCase, messages: [...enquiryCase.messages, staffMessage] };
    const fake = await renderApp("/admin/service-waitlist?case=wl1", admin, {
      routes: {
        "GET /admin/service-waitlist/wl1": { body: { enquiry: waiting, admins: [] } },
        "POST /admin/service-waitlist/wl1/messages/m2/approve": caseAnswer({ messages: [...enquiryCase.messages, { ...staffMessage, review: "" }] }),
        "POST /admin/service-waitlist/wl1/messages/m2/return": caseAnswer({ messages: [...enquiryCase.messages, { ...staffMessage, review: "returned", reviewNote: "Add the costs." }] }),
      },
    });
    expect(await screen.findByText("Waiting for admin check")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Return with a note" }));
    await user.type(screen.getByRole("textbox", { name: /What should change/ }), "Add the costs.");
    await user.click(screen.getByRole("button", { name: "Return with note" }));
    expect(sent(fake, "POST", "/admin/service-waitlist/wl1/messages/m2/return")[0].body).toEqual({ note: "Add the costs." });
    expect(await screen.findByText("Returned for changes")).toBeInTheDocument();
    expect(screen.getByText("Add the costs.")).toBeInTheDocument();
  });

  it("a staff member's message goes to an admin for checking first", async () => {
    const user = userEvent.setup();
    const staff = { id: "s1", fullName: "Nusrat Jahan", email: "nusrat@test.local", role: "staff", staffServices: ["medical"], emailVerified: true, twoFactorEnabled: true };
    const fake = await renderApp("/admin/service-waitlist?case=wl1", staff, {
      routes: {
        // Staff see the service requests (the fake server gives other admin pages to admins only).
        "GET /admin/service-waitlist": adminRoutes["GET /admin/service-waitlist"],
        "GET /admin/service-waitlist/wl1": adminRoutes["GET /admin/service-waitlist/wl1"],
        "POST /admin/service-waitlist/wl1/messages": caseAnswer({}),
      },
    });
    await user.type(await screen.findByRole("textbox", { name: "Message to the customer" }), "We found two hospitals.");
    await user.click(screen.getByRole("button", { name: "Send for admin check" }));
    expect(await screen.findByText(/Sent to an admin for checking/)).toBeInTheDocument();
    expect(sent(fake, "POST", "/admin/service-waitlist/wl1/messages")).toHaveLength(1);
    // Staff do not get the approve buttons.
    expect(screen.queryByRole("button", { name: "Approve and send" })).not.toBeInTheDocument();
  });
});
