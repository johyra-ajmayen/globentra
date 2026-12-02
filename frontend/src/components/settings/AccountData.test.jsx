// "Your data" in settings: download, and the careful delete-account flow.
import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider } from "../../context/AuthContext";
import AccountData from "./AccountData";
import { fakeBackend, renderWithRouter } from "../../test/utils";

const student = { id: "u1", fullName: "Amina Rahman", email: "amina@test.local", role: "applicant" };

function setup(deleteRoute) {
  localStorage.setItem("globentra_token", "saved");
  const fake = fakeBackend({
    "GET /auth/me": { body: { user: student } },
    "DELETE /account": deleteRoute,
  });
  renderWithRouter(<AuthProvider><AccountData /></AuthProvider>, { route: "/settings" });
  return fake;
}

describe("AccountData", () => {
  it("offers a data download", () => {
    setup({ body: {} });
    expect(screen.getByRole("button", { name: "Download my data" })).toBeInTheDocument();
  });

  it("only allows deleting after the password AND the word DELETE are entered", async () => {
    const user = userEvent.setup();
    setup({ body: {} });
    await user.click(screen.getByRole("button", { name: "Delete account" }));
    const confirmButton = screen.getByRole("button", { name: "Delete permanently" });
    expect(confirmButton).toBeDisabled();

    await user.type(screen.getByLabelText("Your password"), "password123");
    expect(confirmButton).toBeDisabled();
    await user.type(screen.getByLabelText("Type DELETE to confirm"), "delete"); // lower case is not enough
    expect(confirmButton).toBeDisabled();
    await user.clear(screen.getByLabelText("Type DELETE to confirm"));
    await user.type(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    expect(confirmButton).toBeEnabled();
  });

  it("a successful delete signs the person out and goes to the login page", async () => {
    const user = userEvent.setup();
    const fake = setup({ body: { message: "Your account and your data have been deleted." } });
    await user.click(screen.getByRole("button", { name: "Delete account" }));
    await user.type(screen.getByLabelText("Your password"), "password123");
    await user.type(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/login"));
    expect(localStorage.getItem("globentra_token")).toBeNull();
    expect(fake.calls.find((c) => c.method === "DELETE").body).toEqual({ password: "password123", confirm: "DELETE" });
  });

  it("a wrong password shows the server's message and keeps the person signed in", async () => {
    const user = userEvent.setup();
    setup({ status: 400, body: { message: "That password is not correct" } });
    await user.click(screen.getByRole("button", { name: "Delete account" }));
    await user.type(screen.getByLabelText("Your password"), "wrong");
    await user.type(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    await user.click(screen.getByRole("button", { name: "Delete permanently" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("That password is not correct");
    expect(localStorage.getItem("globentra_token")).toBe("saved");
    expect(screen.getByTestId("location")).toHaveTextContent("/settings");
  });
});
