// "Forgot password?" on the sign-in page: the link above the password box, the offer after a
// failed sign-in, and the typed email carried over to the reset page.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeBackend } from "../test/utils";
import { renderApp } from "../test/app";

describe("forgot password from the sign-in page", () => {
  it("the link takes the typed email to the reset page, which sends the link", async () => {
    const user = userEvent.setup();
    await renderApp("/login");
    const fake = fakeBackend({
      "GET /auth/me": { status: 401, body: {} },
      "POST /auth/forgot-password": { body: { message: "If an account exists for that email, we've sent a link to reset the password." } },
    });
    await user.type(screen.getByLabelText("Email"), "amina@example.org");
    await user.click(screen.getByRole("link", { name: "Forgot password?" }));

    expect(await screen.findByRole("heading", { name: "Forgot your password?" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("amina@example.org"); // no need to type it again
    await user.click(screen.getByRole("button", { name: /Send/ }));
    expect(await screen.findByText(/we've sent a link/)).toBeInTheDocument();
    expect(fake.calls.find((c) => c.path === "/auth/forgot-password").body).toEqual({ email: "amina@example.org" });
  }, 20000);

  it("after a wrong password, it offers to reset the password", async () => {
    const user = userEvent.setup();
    await renderApp("/login");
    fakeBackend({
      "GET /auth/me": { status: 401, body: {} },
      "POST /auth/login": { status: 401, body: { message: "Invalid email or password" } },
    });
    expect(screen.queryByRole("link", { name: "Reset my password" })).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Email"), "amina@example.org");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getAllByRole("button", { name: "Sign In" }).at(-1));

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password");
    await user.click(screen.getByRole("link", { name: "Reset my password" }));
    expect(await screen.findByRole("heading", { name: "Forgot your password?" })).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveValue("amina@example.org");
  }, 20000);
});
