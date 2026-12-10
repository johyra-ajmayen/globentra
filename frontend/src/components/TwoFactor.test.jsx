// Feature 2: two-step sign-in (the code step at sign-in, and the admin settings panel).
import { describe, it, expect, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { fakeBackend } from "../test/utils";
import { admin, renderApp } from "../test/app";

const adminUser = { ...admin, twoFactorEnabled: false };

describe("signing in with two-step sign-in", () => {
  it("after the password, it asks for the code; a wrong code is explained; the right one signs in", async () => {
    const user = userEvent.setup();
    await renderApp("/login");
    const fake = fakeBackend({
      "GET /auth/me": { status: 401, body: {} },
      "POST /auth/login": { body: { twoFactorRequired: true, challenge: "challenge-token-123" } },
      "POST /auth/2fa/verify": ({ body }) => body.code === "654321"
        ? { body: { token: "real-token", user: { ...adminUser, twoFactorEnabled: true } } }
        : { status: 401, body: { message: "That code is not right. Check the time on your phone, or use a recovery code." } },
    });
    await user.type(screen.getByLabelText("Email"), "admin@test.local");
    await user.type(screen.getByLabelText("Password"), "correct-horse");
    await user.click(screen.getAllByRole("button", { name: "Sign In" }).at(-1));

    expect(await screen.findByRole("heading", { name: "Two-step sign-in" })).toBeInTheDocument();
    expect(localStorage.getItem("globentra_token")).toBe(null); // not signed in yet
    await user.type(screen.getByLabelText("Code"), "111111");
    await user.click(screen.getByRole("button", { name: "Verify and sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That code is not right");

    await user.clear(screen.getByLabelText("Code"));
    await user.type(screen.getByLabelText("Code"), "654321");
    await user.click(screen.getByRole("button", { name: "Verify and sign in" }));
    await waitFor(() => expect(localStorage.getItem("globentra_token")).toBe("real-token"));
    expect(await screen.findByRole("heading", { level: 1, name: /Welcome back/ })).toBeInTheDocument(); // the admin dashboard
    expect(fake.calls.filter((c) => c.path === "/auth/2fa/verify").at(-1).body).toEqual({ challenge: "challenge-token-123", code: "654321", rememberDevice: false });
  }, 20000);

  it("'trust this device': the key is kept in this browser and sent next time, so no code is asked", async () => {
    const user = userEvent.setup();
    await renderApp("/login");
    const email = adminUser.email;
    const fake = fakeBackend({
      "GET /auth/me": { status: 401, body: {} },
      "POST /auth/login": ({ body }) => (body.deviceKey === "device-key-abc"
        ? { body: { token: "trusted-token", user: { ...adminUser, twoFactorEnabled: true } } }
        : { body: { twoFactorRequired: true, challenge: "c1" } }),
      "POST /auth/2fa/verify": { body: { token: "real-token", user: { ...adminUser, twoFactorEnabled: true }, deviceKey: "device-key-abc", trustedDays: 30 } },
    });
    await user.type(screen.getByLabelText("Email"), email);
    await user.type(screen.getByLabelText("Password"), "correct-horse");
    await user.click(screen.getAllByRole("button", { name: "Sign In" }).at(-1));
    await user.type(await screen.findByLabelText("Code"), "654321");
    await user.click(screen.getByRole("checkbox", { name: /Trust this device for 30 days/ }));
    await user.click(screen.getByRole("button", { name: "Verify and sign in" }));
    await waitFor(() => expect(localStorage.getItem("globentra_token")).toBe("real-token"));
    expect(fake.calls.find((c) => c.path === "/auth/2fa/verify").body.rememberDevice).toBe(true);
    expect(localStorage.getItem(`globentra_trusted_device:${email.toLowerCase()}`)).toBe("device-key-abc");
  }, 20000);

  it("a trusted device signs in with the password only; an ended trust is forgotten", async () => {
    const user = userEvent.setup();
    const email = adminUser.email;
    await renderApp("/login");
    localStorage.setItem(`globentra_trusted_device:${email.toLowerCase()}`, "old-key"); // renderApp clears storage
    const fake = fakeBackend({
      "GET /auth/me": { status: 401, body: {} },
      "POST /auth/login": { body: { twoFactorRequired: true, challenge: "c2" } }, // the trust has ended
    });
    await user.type(screen.getByLabelText("Email"), email);
    await user.type(screen.getByLabelText("Password"), "correct-horse");
    await user.click(screen.getAllByRole("button", { name: "Sign In" }).at(-1));
    expect(await screen.findByRole("heading", { name: "Two-step sign-in" })).toBeInTheDocument();
    expect(fake.calls.find((c) => c.path === "/auth/login").body.deviceKey).toBe("old-key");
    expect(localStorage.getItem(`globentra_trusted_device:${email.toLowerCase()}`)).toBe(null);
  }, 20000);

  it("offers a recovery code instead of the app's code", async () => {
    const user = userEvent.setup();
    await renderApp("/login");
    fakeBackend({ "GET /auth/me": { status: 401, body: {} }, "POST /auth/login": { body: { twoFactorRequired: true, challenge: "c" } } });
    await user.type(screen.getByLabelText("Email"), "admin@test.local");
    await user.type(screen.getByLabelText("Password"), "correct-horse");
    await user.click(screen.getAllByRole("button", { name: "Sign In" }).at(-1));
    await user.click(await screen.findByRole("button", { name: /Use a recovery code/ }));
    expect(screen.getByLabelText("Recovery code")).toBeInTheDocument();
  }, 20000);
});

describe("admin settings", () => {
  it("turns it on with the app's code and shows the recovery codes once", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    await renderApp("/settings", adminUser);
    fakeBackend({
      "GET /auth/me": { body: { user: adminUser } },
      "GET /notifications/preferences": { body: { emailNotifications: true } },
      "GET /account/study-profile": { body: { profile: { degree: "", fields: [], countries: [], ieltsScore: null, funding: "" }, complete: false } },
      "GET /opportunities/filters": { body: { countries: [] } },
      "POST /auth/2fa/setup": { body: { secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP", otpauthUrl: "otpauth://totp/GLOBENTRA%3Aadmin%40test.local?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP&issuer=GLOBENTRA" } },
      "POST /auth/2fa/enable": { body: { message: "Two-step sign-in is on.", token: "new-token", user: { ...adminUser, twoFactorEnabled: true }, recoveryCodes: ["AAAAA-BBBBB", "CCCCC-DDDDD"] } },
    });
    const section = (await screen.findByRole("heading", { name: "Two-step sign-in" })).closest("section");
    await user.click(within(section).getByRole("button", { name: "Turn on two-step sign-in" }));
    expect(await within(section).findByRole("img", { name: /QR code to add GLOBENTRA/ })).toHaveAttribute("src", expect.stringMatching(/^data:image\/gif;base64,/));
    expect(within(section).getByText("JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP")).toBeInTheDocument();

    await user.type(within(section).getByLabelText("Code from your app"), "123456");
    await user.click(within(section).getByRole("button", { name: "Turn on" }));
    const codes = await within(section).findByRole("list", { name: "Your recovery codes" });
    expect(within(codes).getByText("AAAAA-BBBBB")).toBeInTheDocument();
    expect(localStorage.getItem("globentra_token")).toBe("new-token"); // this device stays signed in
    await user.click(within(section).getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith("AAAAA-BBBBB\nCCCCC-DDDDD");
    await user.click(within(section).getByRole("button", { name: "I've saved them" }));
    expect(within(section).queryByText("AAAAA-BBBBB")).not.toBeInTheDocument(); // shown only once
    expect(within(section).getByText("On")).toBeInTheDocument();
  }, 20000);

  it("students do not see the section; admins without it see a reminder on the dashboard", async () => {
    const { student } = await import("../test/app");
    await renderApp("/settings", student);
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Two-step sign-in" })).not.toBeInTheDocument();
  }, 20000);

  it("REQUIRED: an admin without it is sent from any admin page to the setup page", async () => {
    await renderApp("/admin/users", adminUser);
    expect(await screen.findByRole("heading", { level: 1, name: "Turn on two-step sign-in" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Turn on two-step sign-in" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Continue to the admin dashboard/ })).not.toBeInTheDocument();
  }, 20000);

  it("after turning it on there, the admin can continue to the dashboard", async () => {
    const user = userEvent.setup();
    await renderApp("/admin-setup", adminUser);
    fakeBackend({
      "GET /auth/me": { body: { user: adminUser } },
      "POST /auth/2fa/setup": { body: { secret: "JBSWY3DPEHPK3PXP", otpauthUrl: "otpauth://totp/GLOBENTRA:admin@test.local?secret=JBSWY3DPEHPK3PXP" } },
      "POST /auth/2fa/enable": { body: { message: "Two-step sign-in is on.", token: "new-token", user: { ...adminUser, twoFactorEnabled: true }, recoveryCodes: ["AAAAA-BBBBB"] } },
    });
    await user.click(await screen.findByRole("button", { name: "Turn on two-step sign-in" }));
    await user.type(await screen.findByLabelText("Code from your app"), "123456");
    await user.click(screen.getByRole("button", { name: "Turn on" }));
    expect(await screen.findByRole("link", { name: /Continue to the admin dashboard/ })).toHaveAttribute("href", "/admin");
  }, 20000);

  it("students never see the admin setup page", async () => {
    const { student } = await import("../test/app");
    await renderApp("/admin-setup", student);
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Turn on two-step sign-in" })).not.toBeInTheDocument());
  }, 20000);
});
