// The page opened from the link sent to a new email address.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import { AuthProvider } from "../context/AuthContext";
import ConfirmEmailChangePage from "./ConfirmEmailChangePage";
import { fakeBackend, renderWithRouter } from "../test/utils";

const TOKEN = "a".repeat(64);

describe("ConfirmEmailChangePage", () => {
  it("confirms the link once and shows the new email", async () => {
    localStorage.removeItem("globentra_token");
    const fake = fakeBackend({
      "POST /auth/email-change/confirm": { body: { message: "ok", user: { id: "u1", email: "amina.new@test.local" } } },
    });
    renderWithRouter(<AuthProvider><ConfirmEmailChangePage /></AuthProvider>, { route: `/confirm-email-change?token=${TOKEN}` });
    expect(await screen.findByRole("heading", { name: "Email changed" })).toBeInTheDocument();
    expect(screen.getByText(/Your email is now amina\.new@test\.local/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign In" })).toHaveAttribute("href", "/login");
    const confirms = fake.calls.filter((c) => c.path === "/auth/email-change/confirm");
    expect(confirms).toHaveLength(1);
    expect(confirms[0].body).toEqual({ token: TOKEN });
  });

  it("explains an expired or used link", async () => {
    localStorage.removeItem("globentra_token");
    fakeBackend({
      "POST /auth/email-change/confirm": { status: 400, body: { message: "This link is invalid or has expired. You can ask for a new one in Settings." } },
    });
    renderWithRouter(<AuthProvider><ConfirmEmailChangePage /></AuthProvider>, { route: `/confirm-email-change?token=${TOKEN}` });
    expect(await screen.findByRole("heading", { name: "We couldn't change your email" })).toBeInTheDocument();
    expect(screen.getByText(/invalid or has expired/)).toBeInTheDocument();
  });

  it("an incomplete link is refused without asking the server", async () => {
    localStorage.removeItem("globentra_token");
    const fake = fakeBackend({});
    renderWithRouter(<AuthProvider><ConfirmEmailChangePage /></AuthProvider>, { route: "/confirm-email-change?token=abc" });
    expect(await screen.findByText("This link is incomplete.")).toBeInTheDocument();
    expect(fake.calls.some((c) => c.path === "/auth/email-change/confirm")).toBe(false);
  });
});
