// Admin -> Site & contact info and Admin -> Messages (Module 31).
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminSiteInfo from "./AdminSiteInfo";
import AdminMessages from "./AdminMessages";
import { fakeBackend, renderWithRoutes } from "../../test/utils";

const EMPTY = { operatorName: "", email: "", phone: "", address: "", officeHours: "", tradeLicense: "", facebookUrl: "", linkedinUrl: "" };

describe("Site & contact info", () => {
  it("lists what is still missing, saves the details, and says they are live", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /admin/site-info": { body: { info: EMPTY, complete: false } },
      "PUT /admin/site-info": ({ body }) => ({ body: { message: "Contact details saved.", info: body, complete: true } }),
    });
    renderWithRoutes(<AdminSiteInfo />);
    expect(await screen.findByText(/Still missing: business or owner name, contact email, phone number, postal address/)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Business or owner name/), "GLOBENTRA Education Services");
    await user.type(screen.getByLabelText(/Contact email/), "support@globentra.example");
    await user.type(screen.getByLabelText(/Phone number/), "+880 1700-000000");
    await user.type(screen.getByLabelText(/Postal address/), "House 1, Road 2, Dhaka");
    await user.click(screen.getByRole("button", { name: "Save details" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Contact details saved.");
    expect(screen.getByText("Complete: these details are live on the site.")).toBeInTheDocument();
    const sent = fake.calls.find((c) => c.method === "PUT").body;
    expect(sent.operatorName).toBe("GLOBENTRA Education Services");
    expect(sent.email).toBe("support@globentra.example");
  });

  it("shows the server's reason for a bad value", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /admin/site-info": { body: { info: EMPTY, complete: false } },
      "PUT /admin/site-info": { status: 400, body: { message: "Facebook link must start with https://" } },
    });
    renderWithRoutes(<AdminSiteInfo />);
    await user.click(await screen.findByRole("button", { name: "Save details" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Facebook link must start with https://");
  });
});

describe("Working days and holidays", () => {
  it("shows the built-in calendar, adds and removes holidays, and sends only filled-in rows", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /admin/site-info": { body: {
        info: EMPTY, complete: false,
        holidays: [{ date: "2027-03-10", name: "Eid-ul-Fitr" }],
        calendar: { weeklyDaysOff: [5, 6], fixedHolidays: [{ monthDay: "12-16", name: "Victory Day" }] },
      } },
      "PUT /admin/site-info": ({ body }) => ({ body: { message: "Contact details saved.", info: body, complete: false, holidays: body.holidays } }),
    });
    renderWithRoutes(<AdminSiteInfo />);
    expect(await screen.findByText(/Friday and Saturday/)).toBeInTheDocument();
    expect(screen.getByText(/Victory Day \(16 Dec\)/)).toBeInTheDocument();
    expect(screen.getByLabelText("Holiday 1 date")).toHaveValue("2027-03-10");

    await user.click(screen.getByRole("button", { name: "Add a holiday" }));
    await user.type(screen.getByLabelText("Holiday 2 date"), "2027-03-11");
    await user.type(screen.getByLabelText("Holiday 2 name"), "Eid-ul-Fitr (2nd day)");
    await user.click(screen.getByRole("button", { name: "Add a holiday" })); // left empty: not sent
    await user.click(screen.getByRole("button", { name: "Remove holiday 1 (Eid-ul-Fitr)" }));
    await user.click(screen.getByRole("button", { name: "Save details" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Contact details saved.");
    const sent = fake.calls.find((c) => c.method === "PUT").body;
    expect(sent.holidays).toEqual([{ date: "2027-03-11", name: "Eid-ul-Fitr (2nd day)" }]);
  });
});

describe("Messages", () => {
  const message = {
    _id: "m1", name: "Amina Rahman", email: "amina@example.org", subject: "SOP review time",
    message: "How long does a review take?", status: "new", language: "bn", createdAt: "2026-12-03T10:00:00Z",
  };

  it("opens a message, offers an email reply, and marks it handled", async () => {
    const user = userEvent.setup();
    let current = { ...message };
    const fake = fakeBackend({
      "GET /admin/messages": ({ url }) => {
        const status = new URL(url).searchParams.get("status");
        const list = !status || status === current.status ? [current] : [];
        return { body: { messages: list, total: list.length, page: 1, pages: 1, counts: { new: current.status === "new" ? 1 : 0, handled: current.status === "handled" ? 1 : 0 } } };
      },
      "PATCH /admin/messages/m1": ({ body }) => { current = { ...current, status: body.status, handledAt: "2026-12-03T11:00:00Z" }; return { body: { message: current } }; },
    });
    renderWithRoutes(<AdminMessages />);

    await user.click(await screen.findByRole("button", { name: /^SOP review time/ }));
    expect(screen.getByText("How long does a review take?")).toBeInTheDocument();
    expect(screen.getByText("বাংলা")).toBeInTheDocument(); // written in Bangla
    expect(screen.getByRole("link", { name: "Reply by email" })).toHaveAttribute("href", "mailto:amina@example.org?subject=Re%3A%20SOP%20review%20time");

    await user.click(screen.getByRole("button", { name: "Mark handled" }));
    expect(await screen.findByText("No new messages")).toBeInTheDocument(); // it left the "New" list
    expect(fake.calls.find((c) => c.method === "PATCH").body).toEqual({ status: "handled" });
    await user.click(screen.getByRole("button", { name: /Handled/ }));
    expect(await screen.findByRole("button", { name: "Reopen" })).toBeInTheDocument();
  }, 20000);

  it("asks before deleting a message", async () => {
    const user = userEvent.setup();
    let gone = false;
    fakeBackend({
      "GET /admin/messages": () => ({ body: { messages: gone ? [] : [message], total: gone ? 0 : 1, page: 1, pages: 1, counts: { new: gone ? 0 : 1, handled: 0 } } }),
      "DELETE /admin/messages/m1": () => { gone = true; return { body: { message: "Message deleted." } }; },
    });
    renderWithRoutes(<AdminMessages />);
    await user.click(await screen.findByRole("button", { name: 'Delete the message "SOP review time"' }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/from Amina Rahman will be removed/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.getByText("No new messages")).toBeInTheDocument());
  });
});
