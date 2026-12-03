// Bangla language foundation (Module 22): complete dictionaries, switching, and Bangla pages.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import en from "./en";
import bn from "./bn";
import { countryLabel, formatNumber, translate, translateTitle } from "./translate";
import { pageNameFor } from "../lib/pageTitles";
import { deadlineInfo } from "../lib/opportunityOptions";
import { renderApp, student } from "../test/app";
import { findA11yProblems } from "../test/a11y";

const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const BANGLA = /[ঀ-৿]/;

describe("dictionaries", () => {
  it("every English text has a Bangla version with the same {placeholders}", () => {
    const missing = Object.keys(en).filter((key) => !(key in bn));
    expect(missing, `missing in bn.js: ${missing.join(", ")}`).toEqual([]);
    for (const key of Object.keys(en)) {
      expect(placeholders(bn[key]), key).toEqual(placeholders(en[key]));
    }
  });

  it("Bangla has no stray keys, and every Bangla text is really in Bangla", () => {
    const extra = Object.keys(bn).filter((key) => !(key in en) && !/^(title|country):/.test(key));
    expect(extra, `keys only in bn.js: ${extra.join(", ")}`).toEqual([]);
    for (const [key, text] of Object.entries(bn)) {
      expect(text.trim().length, key).toBeGreaterThan(0);
      if (key !== "trust.headingAfter" || text) expect(BANGLA.test(text), `${key}: "${text}"`).toBe(true);
    }
  });

  it("every student-facing page title has a Bangla name", () => {
    const paths = ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email", "/opportunities",
      "/opportunities/x", "/document-templates", "/guidance", "/photo-credits", "/dashboard", "/applications", "/saved",
      "/alerts", "/document-studio", "/orders", "/checkout/x", "/assistant", "/notifications", "/settings", "/nope"];
    for (const path of paths) {
      const name = pageNameFor(path);
      expect(translateTitle("bn", name), path).not.toBe(name);
    }
    expect(translateTitle("en", "Sign in")).toBe("Sign in");
  });
});

describe("helpers", () => {
  it("fills in values, falls back to English, and shows unknown keys", () => {
    expect(translate("bn", "nav.signedInAs", { name: "Amina" })).toBe("Amina হিসেবে সাইন ইন করা আছে");
    expect(translate("en", "explore.pageOf", { page: 2, pages: 5 })).toBe("Page 2 of 5");
    expect(translate("fr", "nav.signIn")).toBe("Sign In"); // unknown language -> English
    expect(translate("bn", "no.such.key")).toBe("no.such.key");
  });

  it("numbers, countries and deadlines in Bangla", () => {
    expect(formatNumber("bn", 2027)).toBe("২,০২৭");
    expect(formatNumber("bn", 6, { minimumFractionDigits: 1 })).toBe("৬.০");
    expect(formatNumber("en", 6, { minimumFractionDigits: 1 })).toBe("6.0");
    expect(countryLabel("bn", "Germany")).toBe("জার্মানি");
    expect(countryLabel("bn", "Atlantis")).toBe("Atlantis");
    expect(countryLabel("en", "Germany")).toBe("Germany");

    const bnTools = { t: (k, v) => translate("bn", k, v), n: (v) => formatNumber("bn", v) };
    const inDays = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10) + "T00:00:00Z";
    expect(deadlineInfo(inDays(10), bnTools).label).toMatch(/^আর [০-৯]+ দিন বাকি$/);
    expect(deadlineInfo(null, bnTools).label).toBe("নির্দিষ্ট ডেডলাইন নেই");
    expect(deadlineInfo(null).label).toBe("No fixed deadline"); // no translator: English as before
  });
});

describe("switching the language", () => {
  it("switches the whole page to Bangla and back, remembering the choice", async () => {
    const user = userEvent.setup();
    await renderApp("/opportunities");
    expect(document.documentElement.lang).toBe("en");

    const toggle = screen.getAllByRole("button", { name: "বাংলা" })[0];
    expect(toggle.querySelector("[lang='bn']")).not.toBeNull(); // pronounced as Bangla
    await user.click(toggle);

    expect(document.documentElement.lang).toBe("bn");
    expect(localStorage.getItem("globentra_lang")).toBe("bn");
    const nav = screen.getByRole("navigation", { name: "প্রধান" });
    expect(within(nav).getByRole("link", { name: "সুযোগ খুঁজুন" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("আপনার পরবর্তী সুযোগ খুঁজে নিন");
    await waitFor(() => expect(document.title).toBe("সুযোগ খুঁজুন · GLOBENTRA"));
    // A language switch is not a new page: nothing announced, focus stays on the switch.
    expect(screen.getByTestId("route-announcer")).toHaveTextContent("");
    const back = screen.getAllByRole("button", { name: "English" })[0];
    expect(document.activeElement).toBe(back);

    await user.click(back);
    expect(document.documentElement.lang).toBe("en");
    expect(localStorage.getItem("globentra_lang")).toBe("en");
    await waitFor(() => expect(document.title).toBe("Explore opportunities · GLOBENTRA"));
  }, 20000);

  it("a remembered Bangla choice is used from the start", async () => {
    await renderApp("/", null, { lang: "bn" });
    expect(document.documentElement.lang).toBe("bn");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("আপনার স্বপ্নের জন্য চাই বিশ্বজোড়া একটি গন্তব্য।");
    await waitFor(() => expect(document.title).toBe("GLOBENTRA — বিশ্বজুড়ে সুযোগের প্রবেশদ্বার"));
  }, 20000);
});

describe("pages in Bangla", () => {
  it("Explorer: filters, counts and cards", async () => {
    await renderApp("/opportunities", null, { lang: "bn" });
    expect(screen.getByLabelText("দেশ")).toHaveDisplayValue("সব দেশ");
    expect(screen.getByRole("option", { name: "জার্মানি" })).toHaveValue("Germany"); // label translated, value not
    expect(screen.getByText("১টি সুযোগের মধ্যে ১–১ দেখানো হচ্ছে")).toBeInTheDocument();
    const card = screen.getByRole("heading", { name: "DAAD Master Scholarship" }).closest("article");
    expect(within(card).getByText("স্কলারশিপ")).toBeInTheDocument();
    expect(within(card).getByText("সম্পূর্ণ অর্থায়িত")).toBeInTheDocument();
    expect(within(card).getByText(/^আর [০-৯]+ দিন বাকি$/)).toBeInTheDocument();
  }, 20000);

  it("Sign in: labels and the form's own checks", async () => {
    const user = userEvent.setup();
    await renderApp("/login", null, { lang: "bn" });
    expect(screen.getByRole("heading", { name: "আবার স্বাগতম" })).toBeInTheDocument();
    expect(screen.getByLabelText("ইমেইল")).toBeInTheDocument();
    expect(screen.getByLabelText("পাসওয়ার্ড")).toBeInTheDocument();
    // Create account with a one-letter name: our own check answers in Bangla.
    await user.click(screen.getAllByRole("button", { name: "অ্যাকাউন্ট খুলুন" })[0]);
    await user.type(screen.getByLabelText("পূর্ণ নাম"), "A");
    await user.type(screen.getByLabelText("ইমেইল"), "a@test.local");
    await user.type(screen.getByLabelText("পাসওয়ার্ড"), "password123");
    await user.click(screen.getAllByRole("button", { name: "অ্যাকাউন্ট খুলুন" }).at(-1));
    expect(await screen.findByRole("alert")).toHaveTextContent("আপনার পূর্ণ নাম লিখুন");
  }, 20000);

  it.each([["/", null], ["/opportunities", null], ["/login", null], ["/dashboard", student]])(
    "%s passes the accessibility checks in Bangla",
    async (route, who) => {
      await renderApp(route, who, { lang: "bn" });
      const problems = await findA11yProblems(document.body);
      expect(problems, problems.join("\n")).toEqual([]);
    },
    20000
  );
});
