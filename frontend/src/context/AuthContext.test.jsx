// Signing in, restoring a saved login, and logging out when the session ends.
import { describe, it, expect } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { AuthProvider, useAuth } from "./AuthContext";
import RequireAuth from "../components/RequireAuth";
import { notifySessionExpired } from "../lib/api";
import { fakeBackend } from "../test/utils";

const student = { id: "u1", fullName: "Amina Rahman", email: "amina@test.local", role: "applicant", emailVerified: true };

// Shows what the auth context currently knows.
function Who() {
  const { user, loading, sessionExpired } = useAuth();
  if (loading) return <p>checking…</p>;
  return <p>{user ? `signed in as ${user.fullName}` : "signed out"}{sessionExpired ? " (session expired)" : ""}</p>;
}
const renderAuth = (ui) => render(<AuthProvider>{ui}</AuthProvider>);

describe("AuthContext", () => {
  it("restores a saved login from the backend", async () => {
    localStorage.setItem("globentra_token", "saved");
    fakeBackend({ "GET /auth/me": { body: { user: student } } });
    renderAuth(<Who />);
    expect(screen.getByText("checking…")).toBeInTheDocument();
    expect(await screen.findByText("signed in as Amina Rahman")).toBeInTheDocument();
  });

  it("does not even ask the backend when nobody was signed in", async () => {
    const fake = fakeBackend({});
    renderAuth(<Who />);
    expect(screen.getByText("signed out")).toBeInTheDocument();
    expect(fake.calls).toHaveLength(0);
  });

  it("keeps the saved login if the server is just unreachable", async () => {
    localStorage.setItem("globentra_token", "saved");
    fakeBackend({ "GET /auth/me": async () => { throw new TypeError("Failed to fetch"); } });
    renderAuth(<Who />);
    expect(await screen.findByText("signed out")).toBeInTheDocument();
    expect(localStorage.getItem("globentra_token")).toBe("saved"); // the next visit can restore it
  });

  it("an expired session signs the person out everywhere and remembers why", async () => {
    localStorage.setItem("globentra_token", "saved");
    fakeBackend({ "GET /auth/me": { body: { user: student } } });
    renderAuth(<Who />);
    await screen.findByText("signed in as Amina Rahman");

    act(() => notifySessionExpired());
    expect(await screen.findByText("signed out (session expired)")).toBeInTheDocument();
    expect(localStorage.getItem("globentra_token")).toBeNull();
  });
});

describe("RequireAuth", () => {
  const app = (route) => (
    <AuthProvider>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/login" element={<p>Login page</p>} />
          <Route path="/" element={<p>Home page</p>} />
          <Route element={<RequireAuth />}>
            <Route path="/dashboard" element={<p>Dashboard</p>} />
          </Route>
          <Route element={<RequireAuth role="admin" />}>
            <Route path="/admin" element={<p>Admin area</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );

  it("sends visitors to the login page", async () => {
    fakeBackend({});
    render(app("/dashboard"));
    expect(await screen.findByText("Login page")).toBeInTheDocument();
  });

  it("lets signed-in users in", async () => {
    localStorage.setItem("globentra_token", "saved");
    fakeBackend({ "GET /auth/me": { body: { user: student } } });
    render(app("/dashboard"));
    expect(await screen.findByText("Dashboard")).toBeInTheDocument();
  });

  it("keeps applicants out of the admin area", async () => {
    localStorage.setItem("globentra_token", "saved");
    fakeBackend({ "GET /auth/me": { body: { user: student } } });
    render(app("/admin"));
    expect(await screen.findByText("Home page")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Admin area")).not.toBeInTheDocument());
  });
});
