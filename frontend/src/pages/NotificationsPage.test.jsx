// The full notifications list: grouped by day, filters, and opening one.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import NotificationsPage from "./NotificationsPage";
import { fakeBackend, renderWithRouter } from "../test/utils";

const hoursAgo = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const notes = [
  { _id: "n1", type: "application-deadline", title: "Deadline tomorrow: Chevening", message: "2 items left.", link: "/applications", createdAt: hoursAgo(0.1), readAt: null },
  { _id: "n2", type: "payment-success", title: "Payment received", message: "", link: "/orders", createdAt: hoursAgo(0.2), readAt: hoursAgo(0.1) },
  { _id: "n3", type: "opportunity-match", title: "New match: DAAD", message: "", link: "", createdAt: hoursAgo(24 * 20), readAt: null },
];

describe("NotificationsPage", () => {
  it("groups notifications by day and marks unread ones", async () => {
    fakeBackend({ "GET /notifications": { body: { notifications: notes, unreadCount: 2 } } });
    renderWithRouter(<NotificationsPage />);
    const today = await screen.findByRole("region", { name: "Today" });
    expect(within(today).getByText("Deadline tomorrow: Chevening")).toBeInTheDocument();
    expect(within(today).getByText("Payment received")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Older" })).getByText("New match: DAAD")).toBeInTheDocument();
    expect(screen.getAllByText("Unread.")).toHaveLength(2);
  });

  it("filters to unread or deadline reminders", async () => {
    const user = userEvent.setup();
    fakeBackend({ "GET /notifications": { body: { notifications: notes, unreadCount: 2 } } });
    renderWithRouter(<NotificationsPage />);
    await user.click(await screen.findByRole("button", { name: "Deadlines (1)" }));
    expect(screen.getByText("Deadline tomorrow: Chevening")).toBeInTheDocument();
    expect(screen.queryByText("Payment received")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Unread (2)" }));
    expect(screen.getByText("New match: DAAD")).toBeInTheDocument();
    expect(screen.queryByText("Payment received")).not.toBeInTheDocument();
  });

  it("opening one marks it read and follows its link", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /notifications": { body: { notifications: notes, unreadCount: 2 } },
      "PATCH /notifications/n1/read": { body: {} },
    });
    renderWithRouter(<NotificationsPage />, { route: "/notifications" });
    await user.click(await screen.findByRole("button", { name: /Deadline tomorrow: Chevening/ }));
    await waitFor(() => expect(fake.calls.some((c) => c.method === "PATCH" && c.path === "/notifications/n1/read")).toBe(true));
    expect(screen.getByTestId("location")).toHaveTextContent("/applications");
  });

  it("says so when there is nothing", async () => {
    fakeBackend({ "GET /notifications": { body: { notifications: [], unreadCount: 0 } } });
    renderWithRouter(<NotificationsPage />);
    expect(await screen.findByText("No notifications yet")).toBeInTheDocument();
  });
});
