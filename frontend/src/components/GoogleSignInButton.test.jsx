// "Sign in with Google": hidden when the server has it off; otherwise Google's button is drawn and
// the credential goes to the server. Google's script is replaced by a fake window.google.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import { fakeBackend, renderWithRoutes } from "../test/utils";

// A fake JWT whose payload holds the email (the app reads it only to find a trusted-device key).
const credential = `x.${btoa(JSON.stringify({ email: "rahim@example.com" })).replace(/=+$/, "")}.y`;

let gsi;
beforeEach(() => {
  vi.resetModules(); // the button remembers the server's answer; start fresh each time
  gsi = { initialize: vi.fn(), renderButton: vi.fn((el) => { el.innerHTML = "<button>Continue with Google</button>"; }) };
  window.google = { accounts: { id: gsi } };
  localStorage.clear();
});
afterEach(() => { delete window.google; });

async function renderAuth(routes) {
  const fake = fakeBackend({ "GET /auth/me": { status: 401, body: {} }, ...routes });
  const { AuthProvider } = await import("../context/AuthContext");
  const { default: AuthPage } = await import("../pages/AuthPage");
  renderWithRoutes(<AuthProvider><AuthPage /></AuthProvider>, {
    route: "/login", path: "/login",
    routes: { "/dashboard": <p>Dashboard</p>, "/welcome": <p>Welcome step</p>, "/admin": <p>Admin</p> },
  });
  return fake;
}

describe("GoogleSignInButton", () => {
  it("is not shown when Google sign-in is off on the server", async () => {
    const fake = await renderAuth({ "GET /auth/google/config": { body: { clientId: null } } });
    await waitFor(() => expect(fake.calls.some((c) => c.path === "/auth/google/config")).toBe(true));
    await screen.findByRole("heading", { name: /welcome back/i });
    expect(screen.queryByTestId("google-signin")).not.toBeInTheDocument();
    expect(gsi.initialize).not.toHaveBeenCalled();
  });

  it("draws Google's button and signs a new person in, then opens the welcome step", async () => {
    const fake = await renderAuth({
      "GET /auth/google/config": { body: { clientId: "abc.apps.googleusercontent.com" } },
      "POST /auth/google": { status: 201, body: { token: "t1", created: true, user: { id: "u1", fullName: "Rahim", email: "rahim@example.com", role: "applicant" } } },
    });
    await waitFor(() => expect(gsi.renderButton).toHaveBeenCalled());
    expect(gsi.initialize.mock.calls[0][0].client_id).toBe("abc.apps.googleusercontent.com");
    expect(screen.getByText("Continue with Google")).toBeInTheDocument();

    await act(async () => { gsi.initialize.mock.calls.at(-1)[0].callback({ credential }); });
    expect(await screen.findByText("Welcome step")).toBeInTheDocument();
    const sent = fake.calls.find((c) => c.method === "POST" && c.path === "/auth/google");
    expect(sent.body).toMatchObject({ credential, language: "en" });
    expect(localStorage.getItem("globentra_token")).toBe("t1");
  });

  it("an admin is asked for the two-step code", async () => {
    await renderAuth({
      "GET /auth/google/config": { body: { clientId: "abc.apps.googleusercontent.com" } },
      "POST /auth/google": { body: { twoFactorRequired: true, challenge: "challenge-token-123" } },
    });
    await waitFor(() => expect(gsi.initialize).toHaveBeenCalled());
    await act(async () => { gsi.initialize.mock.calls.at(-1)[0].callback({ credential }); });
    await waitFor(() => expect(document.getElementById("tf-code")).toBeInTheDocument()); // the code step
    expect(localStorage.getItem("globentra_token")).toBeNull();
  });

  it("shows the server's reason when Google sign-in is refused", async () => {
    await renderAuth({
      "GET /auth/google/config": { body: { clientId: "abc.apps.googleusercontent.com" } },
      "POST /auth/google": { status: 401, body: { message: "Your Google account's email is not verified yet." } },
    });
    await waitFor(() => expect(gsi.initialize).toHaveBeenCalled());
    await act(async () => { gsi.initialize.mock.calls.at(-1)[0].callback({ credential }); });
    expect(await screen.findByRole("alert")).toHaveTextContent("not verified yet");
  });
});
