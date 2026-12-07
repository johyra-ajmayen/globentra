// Module 23: the rest of the student pages in Bangla (opportunity page, templates, guidance,
// account recovery, dashboard, saved, alerts, notifications, settings).
import { describe, it, expect } from "vitest";
import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, student } from "../test/app";
import { findA11yProblems } from "../test/a11y";
import { timeAgo } from "../lib/notificationIcons";
import { translate, formatNumber } from "./translate";

describe("pages in Bangla (Module 23)", () => {
  it("opportunity page: sections, facts, deadline and the main action", async () => {
    await renderApp("/opportunities/o1", null, { lang: "bn" });
    expect(screen.getByRole("heading", { name: "যোগ্যতা" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "মূল তথ্য" })).toBeInTheDocument();
    expect(screen.getByText("জার্মানি", { selector: "dd" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /অফিসিয়াল ওয়েবসাইটে আবেদন করুন/ })).toHaveAttribute("href", "https://www.daad.de/example");
    expect(screen.getByText("বাংলাদেশি আবেদনকারীদের জন্য নিশ্চিত")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /আমার আবেদন ট্র্যাক করুন/ })).toBeInTheDocument();
  }, 20000);

  it("dashboard: welcome, numbers in Bangla digits, and the next steps", async () => {
    await renderApp("/dashboard", student, { lang: "bn" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("আবার স্বাগতম, Amina।");
    expect(screen.getByRole("heading", { name: "আপনার পরবর্তী ধাপ" })).toBeInTheDocument();
    expect(screen.getByText("“My Harvard SOP” নিয়ে আমাদের দলের একটি প্রশ্ন আছে। আপনি উত্তর দিলে কাজ আবার চলবে।")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /উত্তর দিন/ })).toHaveAttribute("href", "/document-studio?tab=requests");
    expect(screen.getByText("DAAD Master Scholarship-এর ডকুমেন্ট শেষ করুন: ২টির মধ্যে ১টি তৈরি।")).toBeInTheDocument();
    expect(screen.getByText("সংরক্ষিত সুযোগ")).toBeInTheDocument();
  }, 20000);

  it("settings: every section in Bangla, and the language can be chosen there", async () => {
    const user = userEvent.setup();
    await renderApp("/settings", student, { lang: "bn" });
    for (const name of ["প্রোফাইল", "পাসওয়ার্ড", "নোটিফিকেশন", "আপনার তথ্য", "ভাষা", "দেখার ধরন"]) {
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    }
    const languages = screen.getByRole("group", { name: "ভাষা" });
    expect(within(languages).getByRole("button", { name: "বাংলা" })).toHaveAttribute("aria-pressed", "true");
    await user.click(within(languages).getByRole("button", { name: "English" }));
    expect(document.documentElement.lang).toBe("en");
    expect(await screen.findByRole("heading", { name: "Profile & settings" })).toBeInTheDocument();
  }, 20000);

  it("password form checks answer in Bangla", async () => {
    const user = userEvent.setup();
    await renderApp("/settings", student, { lang: "bn" });
    await user.click(screen.getByRole("button", { name: "পাসওয়ার্ড আপডেট করুন" }));
    expect(await screen.findByText("বর্তমান পাসওয়ার্ড লিখুন")).toBeInTheDocument();
  }, 20000);

  it("notifications and search alerts", async () => {
    await renderApp("/notifications", student, { lang: "bn" });
    expect(screen.getByRole("button", { name: "সব (১)" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "পড়া হয়নি (১)" })).toBeInTheDocument();
  }, 20000);

  it("unknown addresses say the page was not found (no longer 'on its way')", async () => {
    await renderApp("/no-such-page", null, { lang: "bn" });
    expect(screen.getByRole("heading", { name: "পাতাটি খুঁজে পাওয়া যায়নি" })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe("পাতাটি খুঁজে পাওয়া যায়নি · GLOBENTRA"));
  }, 20000);

  it("'time ago' in both languages", () => {
    const minutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    expect(timeAgo(minutesAgo)).toBe("5 min ago");
    const bn = { t: (k, v) => translate("bn", k, v), n: (v) => formatNumber("bn", v), lang: "bn" };
    expect(timeAgo(minutesAgo, bn)).toBe("৫ মিনিট আগে");
  });

  const PAGES = [
    ["/opportunities/o1", null], ["/document-templates", null], ["/guidance", null], ["/forgot-password", null],
    [`/reset-password?token=${"a".repeat(64)}`, null], ["/verify-email?token=bad", null], ["/photo-credits", null],
    ["/saved", student], ["/alerts", student], ["/notifications", student], ["/settings", student],
  ];
  it.each(PAGES)("%s passes the accessibility checks in Bangla", async (route, who) => {
    await renderApp(route, who, { lang: "bn" });
    const problems = await findA11yProblems(document.body);
    expect(problems, problems.join("\n")).toEqual([]);
  }, 20000);
});
