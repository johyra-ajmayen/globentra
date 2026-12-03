// Module 25: the language follows the account, and server messages are shown in Bangla.
import { describe, it, expect, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { api } from "../lib/api";
import { fakeBackend } from "../test/utils";
import { renderApp, student } from "../test/app";
import { serverMessageInBangla } from "./serverMessages";

afterEach(() => { document.documentElement.lang = "en"; });

describe("server messages in Bangla", () => {
  it("knows the common messages, fills in changing parts, and leaves unknown ones as written", () => {
    expect(serverMessageInBangla("Invalid email or password")).toBe("ইমেইল বা পাসওয়ার্ড ভুল");
    expect(serverMessageInBangla('You already saved this search as "Germany"')).toBe('এই সার্চটি আগেই "Germany" নামে সংরক্ষণ করেছেন');
    expect(serverMessageInBangla("You can save up to 10 searches. Delete one to save another.")).toMatch(/^সর্বোচ্চ ১০টি সার্চ/);
    expect(serverMessageInBangla("Some brand new message")).toBe("Some brand new message");
  });

  it("api() shows server errors in the page's language", async () => {
    fakeBackend({ "POST /auth/login": { status: 401, body: { message: "Invalid email or password" } } });
    document.documentElement.lang = "bn";
    await expect(api("/auth/login", { method: "POST", body: {} })).rejects.toThrow("ইমেইল বা পাসওয়ার্ড ভুল");
    document.documentElement.lang = "en";
    await expect(api("/auth/login", { method: "POST", body: {} })).rejects.toThrow("Invalid email or password");
  });

  it("the sign-in form shows the server's answer in Bangla", async () => {
    const user = userEvent.setup();
    await renderApp("/login", null, { lang: "bn" });
    fakeBackend({ "GET /auth/me": { status: 401, body: {} }, "POST /auth/login": { status: 401, body: { message: "Invalid email or password" } } });
    await user.type(screen.getByLabelText("ইমেইল"), "a@test.local");
    await user.type(screen.getByLabelText("পাসওয়ার্ড"), "wrongpass");
    await user.click(screen.getAllByRole("button", { name: "সাইন ইন" }).at(-1));
    expect(await screen.findByRole("alert")).toHaveTextContent("ইমেইল বা পাসওয়ার্ড ভুল");
  }, 20000);
});

describe("the language follows the account", () => {
  const profilePatches = (fake) => fake.calls.filter((c) => c.method === "PATCH" && c.path === "/auth/profile").map((c) => c.body);

  it("a new device with no choice takes the account's language", async () => {
    const fake = await renderApp("/dashboard", { ...student, language: "bn" });
    await waitFor(() => expect(document.documentElement.lang).toBe("bn"));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("আবার স্বাগতম");
    expect(profilePatches(fake)).toEqual([]); // nothing to save
  }, 20000);

  it("a choice made on this device is saved to the account", async () => {
    const fake = await renderApp("/dashboard", student, { lang: "bn" }); // account: English
    await waitFor(() => expect(profilePatches(fake)).toEqual([{ language: "bn" }]));
  }, 20000);

  it("switching the language while signed in saves it to the account", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/dashboard", student);
    expect(profilePatches(fake)).toEqual([]);
    await user.click(screen.getAllByRole("button", { name: "বাংলা" })[0]);
    await waitFor(() => expect(profilePatches(fake)).toEqual([{ language: "bn" }]));
  }, 20000);

  it("a new account starts in the language of the page", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/register", null, { lang: "bn" });
    await user.type(screen.getByLabelText("পূর্ণ নাম"), "Rafi Test");
    await user.type(screen.getByLabelText("ইমেইল"), "rafi@test.local");
    await user.type(screen.getByLabelText("পাসওয়ার্ড"), "password123");
    await user.click(screen.getAllByRole("button", { name: "অ্যাকাউন্ট খুলুন" }).at(-1));
    await waitFor(() => expect(fake.calls.find((c) => c.path === "/auth/register")?.body).toMatchObject({ language: "bn", email: "rafi@test.local" }));
  }, 20000);
});
