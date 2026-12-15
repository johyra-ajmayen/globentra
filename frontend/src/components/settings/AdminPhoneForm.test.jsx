// Settings -> Phone for security codes (admins): number + password -> texted code -> verified.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AuthProvider } from "../../context/AuthContext";
import AdminPhoneForm from "./AdminPhoneForm";
import { fakeBackend, renderWithRouter } from "../../test/utils";

const admin = { id: "a1", fullName: "Admin", email: "admin@test.local", role: "admin", phone: null };

function setup(routes = {}, me = admin) {
  localStorage.setItem("globentra_token", "saved");
  const fake = fakeBackend({ "GET /auth/me": { body: { user: me } }, ...routes });
  renderWithRouter(<AuthProvider><AdminPhoneForm /></AuthProvider>, { route: "/settings" });
  return fake;
}

describe("AdminPhoneForm", () => {
  it("checks the number, texts a code, then verifies it", async () => {
    const user = userEvent.setup();
    const fake = setup({
      "POST /auth/phone": { body: { message: "We sent a 6-digit code to +880 1••• •••678." } },
      "POST /auth/phone/verify": { body: { message: "ok", user: { ...admin, phone: "+880 1••• •••678" } } },
    });
    expect(await screen.findByText("No phone added yet.")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Mobile number"), "12345");
    await user.click(screen.getByRole("button", { name: "Text me a code" }));
    expect(screen.getByText("Enter a Bangladesh mobile number, e.g. 01712 345678.")).toBeInTheDocument();
    expect(screen.getByText("Please enter your password")).toBeInTheDocument();
    expect(screen.queryByLabelText("Code from your authenticator app")).not.toBeInTheDocument(); // first number

    await user.clear(screen.getByLabelText("Mobile number"));
    await user.type(screen.getByLabelText("Mobile number"), "01712 345678");
    await user.type(screen.getByLabelText("Your password"), "password123");
    await user.click(screen.getByRole("button", { name: "Text me a code" }));
    expect(await screen.findByRole("status")).toHaveTextContent("We sent a 6-digit code");
    expect(fake.calls.find((c) => c.path === "/auth/phone").body).toEqual({ phone: "01712 345678", currentPassword: "password123" });

    await user.type(screen.getByLabelText("6-digit code from the text message"), "123456");
    await user.click(screen.getByRole("button", { name: "Verify phone" }));
    expect(await screen.findByText("Your phone number is verified.")).toBeInTheDocument();
    expect(screen.getByText("+880 1••• •••678")).toBeInTheDocument();
    expect(fake.calls.find((c) => c.path === "/auth/phone/verify").body).toEqual({ code: "123456" });
  });

  it("replacing a verified number asks for the authenticator code too", async () => {
    const user = userEvent.setup();
    const fake = setup({ "POST /auth/phone": { body: { message: "sent" } } }, { ...admin, phone: "+880 1••• •••678" });
    await user.type(await screen.findByLabelText("New mobile number"), "01812345678");
    await user.type(screen.getByLabelText("Your password"), "password123");
    await user.click(screen.getByRole("button", { name: "Text me a code" }));
    expect(screen.getByText("Enter the 6-digit code from your authenticator app")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Code from your authenticator app"), "654321");
    await user.click(screen.getByRole("button", { name: "Text me a code" }));
    await screen.findByLabelText("6-digit code from the text message");
    expect(fake.calls.find((c) => c.path === "/auth/phone").body).toEqual({ phone: "01812345678", currentPassword: "password123", authCode: "654321" });
  });
});
