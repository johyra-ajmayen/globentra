// The one helper every page uses to talk to the backend.
import { describe, it, expect, vi } from "vitest";
import { api, assetUrl, messageForStatus, OFFLINE_MESSAGE, SESSION_EXPIRED_EVENT } from "./api";
import { fakeBackend } from "../test/utils";

describe("api()", () => {
  it("returns the data and sends the saved login token", async () => {
    localStorage.setItem("globentra_token", "abc123");
    const fake = fakeBackend({ "GET /saved/ids": { body: { ids: ["1"] } } });
    expect(await api("/saved/ids")).toEqual({ ids: ["1"] });
    expect(fake.calls[0].url).toBe("http://api.test/api/saved/ids");
    expect(fake.calls[0].headers.Authorization).toBe("Bearer abc123");
  });

  it("sends JSON bodies", async () => {
    const fake = fakeBackend({ "POST /auth/login": { body: { token: "t" } } });
    await api("/auth/login", { method: "POST", body: { email: "a@b.c", password: "x" } });
    expect(fake.calls[0].body).toEqual({ email: "a@b.c", password: "x" });
    expect(fake.calls[0].headers["Content-Type"]).toBe("application/json");
  });

  it("passes the backend's error message along", async () => {
    fakeBackend({ "POST /document-requests": { status: 400, body: { message: "Title is required" } } });
    await expect(api("/document-requests", { method: "POST", body: {} })).rejects.toThrow("Title is required");
  });

  it("gives a friendly message when the server cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(api("/health")).rejects.toThrow(OFFLINE_MESSAGE);
  });

  it("does not crash on an HTML error page (no 'Unexpected token <')", async () => {
    fakeBackend({ "GET /opportunities": { status: 502, raw: "<html>Bad Gateway</html>" } });
    await expect(api("/opportunities")).rejects.toThrow("The server had a problem. Please try again in a moment.");
  });

  it("an empty successful answer becomes {}", async () => {
    fakeBackend({ "DELETE /saved/1": { status: 200, raw: "" } });
    expect(await api("/saved/1", { method: "DELETE" })).toEqual({});
  });

  it("a rejected login token logs out everywhere (session expired)", async () => {
    localStorage.setItem("globentra_token", "old");
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);
    fakeBackend({ "GET /saved/ids": { status: 401, body: { message: "Session expired" } } });

    await expect(api("/saved/ids")).rejects.toThrow("Session expired");
    expect(localStorage.getItem("globentra_token")).toBeNull();
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
  });

  it("a wrong password at login is NOT treated as an expired session", async () => {
    localStorage.setItem("globentra_token", "still-valid");
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);
    fakeBackend({ "POST /auth/login": { status: 401, body: { message: "Invalid email or password" } } });

    await expect(api("/auth/login", { method: "POST", body: {} })).rejects.toThrow("Invalid email or password");
    expect(localStorage.getItem("globentra_token")).toBe("still-valid");
    expect(listener).not.toHaveBeenCalled();
    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
  });
});

describe("helpers", () => {
  it("assetUrl points /uploads at the backend and leaves other paths alone", () => {
    expect(assetUrl("/uploads/x.jpg")).toBe("http://api.test/uploads/x.jpg");
    expect(assetUrl("/images/hero.svg")).toBe("/images/hero.svg");
    expect(assetUrl("")).toBe("");
  });

  it("messageForStatus explains common errors in plain words", () => {
    expect(messageForStatus(403)).toMatch(/permission/);
    expect(messageForStatus(429)).toMatch(/Too many attempts/);
    expect(messageForStatus(500)).toMatch(/server had a problem/);
  });
});
