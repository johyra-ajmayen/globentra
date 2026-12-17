// Accessibility in a REAL browser (Module 26): the same WCAG 2.1 A/AA checks as the frontend
// tests, plus COLOUR CONTRAST, which the simulated browser (jsdom) cannot measure.
// Light and dark mode, public, student and admin pages. Also icons: axe checks text only, so an
// icon in nearly the colour of its badge (e.g. light on white in dark mode) is caught separately.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { startStack, stopStack, openWindow, url } from "../stack.js";
import { findFaintIcons } from "../iconContrast.js";
import { createUser, clearDatabase } from "../../backend/tests/helpers.js";

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"];

let student, admin, opportunityId, offerId;
before(async () => {
  await startStack();
  const { default: Opportunity } = await import("../../backend/src/models/opportunity.js");
  await clearDatabase();
  student = await createUser();
  admin = await createUser({ role: "admin" });
  const opp = await Opportunity.create({
    title: "DAAD Master Scholarship", type: "scholarship", country: "Germany", status: "published",
    organization: "DAAD", description: "A fully funded master's scholarship used by the end-to-end tests.",
    officialLink: "https://example.com/daad", degreeLevels: ["master"], fundingType: "fully-funded",
    requiredDocuments: ["CV"], deadline: new Date(Date.now() + 20 * 86400000), verified: true, lastVerifiedAt: new Date(),
  });
  opportunityId = String(opp._id);
  // An application with an offer, for the "After your offer" page (task 14); one item ticked.
  const { default: Application } = await import("../../backend/src/models/application.js");
  const { GENERAL_LISTS, itemId } = await import("../../backend/src/utils/afterOffer.js");
  const offer = await Application.create({
    user: student.user._id, title: "DAAD Master Scholarship", country: "Germany", status: "offer",
    afterOfferDone: [itemId("visa", GENERAL_LISTS.visa.en[0])],
  });
  offerId = String(offer._id);
  // Consultations (Phase 5): free times for the student to pick, and one booked by another
  // student, which the admin sees with its video-link field.
  const { default: Consultation } = await import("../../backend/src/models/consultation.js");
  const other = await createUser();
  const day = new Date(Date.now() + 3 * 86400000);
  day.setUTCHours(10, 0, 0, 0); // 4:00 pm in Bangladesh
  await Consultation.insertMany([0, 1, 2].map((i) => ({ startsAt: new Date(day.getTime() + i * 30 * 60000), durationMinutes: 30, status: "open", createdBy: admin.user._id })));
  await Consultation.create({
    startsAt: new Date(day.getTime() + 86400000), durationMinutes: 30, status: "booked", student: other.user._id,
    topic: "funding", question: "Which scholarships fit me?", bookedAt: new Date(), createdBy: admin.user._id,
  });
  // Cost planner (Phase 5): a published Germany guide with yearly and one-time costs.
  const { default: CountryGuide } = await import("../../backend/src/models/countryGuide.js");
  await CountryGuide.create({
    country: "Germany", en: { summary: "Low or no tuition at public universities." }, isPublished: true,
    costCurrency: "EUR", tuitionFrom: 0, tuitionTo: 3000, livingPerYear: 11904, checkedAt: new Date(),
    oneTimeCosts: [
      { labelEn: "Visa fee", labelBn: "ভিসা ফি", amount: 75, currency: "EUR" },
      { labelEn: "Blocked account", labelBn: "ব্লকড অ্যাকাউন্ট", amount: 11904, currency: "EUR", proofOfFunds: true },
    ],
    sources: [{ label: "DAAD", url: "https://www.daad.de/en/" }],
  });
});
after(stopStack);

// Opens the page (signed in when asked), shows everything (scrolls, so lazy parts appear),
// then runs axe inside the page and returns readable problems.
async function problemsOn(path, { who = null, dark = false } = {}) {
  const { page, context } = await openWindow({ dark });
  await page.setBypassCSP(true); // only so the checker script can be added to the page
  if (who) await page.evaluateOnNewDocument((token) => localStorage.setItem("globentra_token", token), who.auth.slice(7));
  await page.goto(url(path), { waitUntil: "networkidle0" });
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
    window.scrollTo(0, 0);
  });
  await new Promise((r) => setTimeout(r, 400)); // let fade-ins finish
  await page.addScriptTag({ content: axeSource });
  const violations = await page.evaluate(async (tags) => {
    const result = await window.axe.run(document, { runOnly: { type: "tag", values: tags }, resultTypes: ["violations"] });
    return result.violations.map((v) => ({
      id: v.id, help: v.help,
      nodes: v.nodes.slice(0, 4).map((n) => `${n.target.join(" ")} :: ${(n.any[0]?.message || n.failureSummary || "").replace(/\s+/g, " ").slice(0, 160)}`),
    }));
  }, TAGS);
  const faintIcons = await page.evaluate(findFaintIcons);
  await context.close();
  return [
    ...violations.map((v) => `${v.id}: ${v.help}\n    ${v.nodes.join("\n    ")}`),
    ...faintIcons.map((icon) => `icon-contrast: an icon is hard to see (below 3:1 against what is behind it)\n    ${icon}`),
  ];
}

// A page whose address is known only once the test data exists; label: its name in the test list.
const dynamic = (label, make) => Object.assign(make, { label });

const PAGES = [
  ["/", null], ["/opportunities", null], [dynamic("/opportunities/:id", () => `/opportunities/${opportunityId}`), null], ["/login", null], ["/register", null],
  ["/document-templates", null], ["/guidance", null], ["/photo-credits", null], ["/pricing", null], ["/about", null], ["/destinations", null], ["/destinations/Germany", null], ["/contact", null], ["/services", null], ["/services/jobs", null], ["/refund-policy", null], ["/community", null],
  ["/dashboard", "student"], ["/applications", "student"], ["/document-studio", "student"], ["/alerts", "student"],
  ["/settings", "student"], ["/welcome", "student"], ["/recommendations", "student"], [dynamic("/applications/:id/after-offer", () => `/applications/${offerId}/after-offer`), "student"], ["/settings", "admin"], ["/assistant", "student"], ["/admin", "admin"], ["/admin/country-guides", "admin"],
  ["/community?tab=mine", "student"], ["/community/new?kind=story", "student"], ["/admin/community", "admin"],
  ["/consultations", "student"], ["/admin/consultations", "admin"],
  ["/interview-practice?country=Germany", "student"], ["/admin/interview-questions", "admin"],
  ["/support", "student"], ["/support/new", "student"], ["/admin/support", "admin"], ["/admin/ai", "admin"], ["/admin/service-waitlist", "admin"], ["/admin/service-options", "admin"],
  ["/cost-planner?country=Germany", null], [dynamic("/cost-planner?opportunity=:id", () => `/cost-planner?opportunity=${opportunityId}`), "student"],
];

for (const dark of [false, true]) {
  for (const [path, who] of PAGES) {
    const label = typeof path === "function" ? path.label : path;
    test(`${label} (${who || "visitor"}, ${dark ? "dark" : "light"} mode) meets WCAG 2.1 AA, including colour contrast`, async () => {
      const problems = await problemsOn(typeof path === "function" ? path() : path, { who: who === "student" ? student : who === "admin" ? admin : null, dark });
      assert.deepEqual(problems, [], problems.join("\n"));
    });
  }
}
