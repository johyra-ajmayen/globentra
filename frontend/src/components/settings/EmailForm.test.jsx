// Settings -> Email address: ask for a change (link to the new address), see it waiting, cancel it.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider } from "../../context/AuthContext";
import EmailForm from "./EmailForm";
import { fakeBackend, renderWithRouter } from "../../test/utils";

const student = { id: "u1", fullName: "Amina Rahman", email: "amina@test.local", role: "applicant", pendingEmail: null };

function setup(routes = {}, me = student) {
  localStorage.setItem("globentra_token", "saved");
  const fake = fakeBackend({ "GET /auth/me": { body: { user: me } }, ...routes });
  renderWithRouter(<AuthProvider><EmailForm /></AuthProvider>, { route: "/settings" });
  return fake;
}

describe("EmailForm", () => {
  it("checks the form first, then sends the new address and password", async () => {
    const user = userEvent.setup();
    const fake = setup({
      "POST /auth/email-change": { body: { message: "ok", user: { ...student, pendingEmail: "amina.new@test.local" } } },
    });
    expect(await screen.findByText("amina@test.local")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Send confirmation link" }));
    expect(screen.getByText("Please enter a valid email")).toBeInTheDocument();
    expect(screen.getByText("Please enter your password")).toBeInTheDocument();

    await user.type(screen.getByLabelText("New email"), "AMINA@test.local");
    await user.click(screen.getByRole("button", { name: "Send confirmation link" }));
    expect(screen.getByText("This is already your email")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("New email"));
    await user.type(screen.getByLabelText("New email"), "amina.new@test.local");
    await user.type(screen.getByLabelText("Your password"), "password123");
    await user.click(screen.getByRole("button", { name: "Send confirmation link" }));

    expect(await screen.findByText(/Waiting for confirmation/)).toHaveTextContent("amina.new@test.local");
    expect(screen.getByLabelText("New email")).toHaveValue(""); // the form is cleared
    const sent = fake.calls.find((c) => c.method === "POST" && c.path === "/auth/email-change");
    expect(sent.body).toEqual({ newEmail: "amina.new@test.local", currentPassword: "password123" });
  });

  it("shows the server's reason, e.g. a wrong password", async () => {
    const user = userEvent.setup();
    setup({ "POST /auth/email-change": { status: 400, body: { message: "Current password is incorrect" } } });
    await screen.findByText("amina@test.local");
    await user.type(screen.getByLabelText("New email"), "other@test.local");
    await user.type(screen.getByLabelText("Your password"), "wrong-one");
    await user.click(screen.getByRole("button", { name: "Send confirmation link" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Current password is incorrect");
  });

  it("a waiting change can be cancelled", async () => {
    const user = userEvent.setup();
    const fake = setup(
      { "DELETE /auth/email-change": { body: { message: "ok", user: student } } },
      { ...student, pendingEmail: "amina.new@test.local" },
    );
    await user.click(await screen.findByRole("button", { name: "Cancel this change" }));
    expect(await screen.findByRole("status")).toHaveTextContent("The email change was cancelled.");
    expect(screen.queryByText(/Waiting for confirmation/)).not.toBeInTheDocument();
    expect(fake.calls.some((c) => c.method === "DELETE" && c.path === "/auth/email-change")).toBe(true);
  });
});
