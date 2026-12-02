// The 🔔 in the navbar: unread counter, dropdown, opening and marking notifications.
import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider } from "../context/AuthContext";
import NotificationBell from "./NotificationBell";
import { fakeBackend, renderWithRouter } from "../test/utils";

const student = { id: "u1", fullName: "Amina Rahman", email: "amina@test.local", role: "applicant" };
const notes = [
  { _id: "n1", type: "request-status", title: "We need more information: My SOP", message: "Please reply.", link: "/document-studio?tab=requests", readAt: null, createdAt: new Date().toISOString() },
  { _id: "n2", type: "payment-success", title: "Payment received: BDT 1,500", message: "", link: "/orders", readAt: null, createdAt: new Date().toISOString() },
];

function signedInBackend(extra = {}) {
  localStorage.setItem("globentra_token", "saved");
  return fakeBackend({
    "GET /auth/me": { body: { user: student } },
    "GET /notifications/unread-count": { body: { unreadCount: 2 } },
    "GET /notifications": { body: { notifications: notes, unreadCount: 2 } },
    "PATCH /notifications/n1/read": { body: { notification: { ...notes[0], readAt: new Date().toISOString() } } },
    "POST /notifications/read-all": { body: { updated: 2, unreadCount: 0 } },
    ...extra,
  });
}
const renderBell = () => renderWithRouter(<AuthProvider><NotificationBell /></AuthProvider>, { route: "/dashboard" });

describe("NotificationBell", () => {
  it("is not shown to visitors", async () => {
    const fake = fakeBackend({});
    renderBell();
    expect(screen.queryByRole("button", { name: /Notifications/ })).not.toBeInTheDocument();
    expect(fake.calls).toHaveLength(0);
  });

  it("shows the unread count in its label and badge", async () => {
    signedInBackend();
    renderBell();
    expect(await screen.findByRole("button", { name: "Notifications, 2 unread" })).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("opens a list; clicking a notification marks it read and goes to its page", async () => {
    const user = userEvent.setup();
    const fake = signedInBackend();
    renderBell();
    await user.click(await screen.findByRole("button", { name: "Notifications, 2 unread" }));
    const item = await screen.findByText("We need more information: My SOP");
    expect(screen.getByText("Payment received: BDT 1,500")).toBeInTheDocument();

    await user.click(item);
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/document-studio?tab=requests"));
    expect(fake.calls.some((c) => c.method === "PATCH" && c.path === "/notifications/n1/read")).toBe(true);
    expect(screen.getByRole("button", { name: "Notifications, 1 unread" })).toBeInTheDocument();
  });

  it("'Mark all as read' clears the counter", async () => {
    const user = userEvent.setup();
    const fake = signedInBackend();
    renderBell();
    await user.click(await screen.findByRole("button", { name: "Notifications, 2 unread" }));
    await user.click(await screen.findByRole("button", { name: "Mark all as read" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Notifications" })).toBeInTheDocument());
    expect(fake.calls.some((c) => c.method === "POST" && c.path === "/notifications/read-all")).toBe(true);
  });

  it("says when there is nothing new", async () => {
    const user = userEvent.setup();
    signedInBackend({
      "GET /notifications/unread-count": { body: { unreadCount: 0 } },
      "GET /notifications": { body: { notifications: [], unreadCount: 0 } },
    });
    renderBell();
    await user.click(await screen.findByRole("button", { name: "Notifications" }));
    expect(await screen.findByText("You're all caught up.")).toBeInTheDocument();
  });

  it("closes with the Escape key", async () => {
    const user = userEvent.setup();
    signedInBackend();
    renderBell();
    await user.click(await screen.findByRole("button", { name: "Notifications, 2 unread" }));
    await screen.findByText("See all notifications");
    await user.keyboard("{Escape}");
    expect(screen.queryByText("See all notifications")).not.toBeInTheDocument();
  });
});
