// The floating "GLOBENTRA AI Assistant" in a REAL browser: the chat head never covers a button or
// link (phone and desktop, top and bottom of every public and student page, above the phone
// "apply" bar), the window
// is full screen on phones, a real Demo answer arrives from the real backend, and the open window
// meets WCAG 2.1 AA (including colour contrast) in light and dark mode.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { startStack, stopStack, openWindow, url } from "../stack.js";
import { createUser, clearDatabase } from "../../backend/tests/helpers.js";

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"];
const HEAD = 'button[aria-label^="Open GLOBENTRA AI Assistant"]';

let student, opportunityId;
before(async () => {
  await startStack();
  await clearDatabase();
  const { default: Opportunity } = await import("../../backend/src/models/opportunity.js");
  const opp = await Opportunity.create({
    title: "DAAD Master Scholarship", type: "scholarship", country: "Germany", status: "published",
    organization: "DAAD", description: "A fully funded master's scholarship used by the chat widget tests.",
    officialLink: "https://example.com/daad", degreeLevels: ["master"], fundingType: "fully-funded",
    requiredDocuments: ["CV"], deadline: new Date(Date.now() + 20 * 86400000), verified: true, lastVerifiedAt: new Date(),
  });
  opportunityId = String(opp._id);
  student = await createUser();
});
after(stopStack);

async function open(path, { width, height, who = null, dark = false, axe = false }) {
  const win = await openWindow({ width, height, dark });
  if (axe) await win.page.setBypassCSP(true); // only so the checker script can be added to the page
  if (who) await win.page.evaluateOnNewDocument((token) => localStorage.setItem("globentra_token", token), who.auth.slice(7));
  await win.page.goto(url(path), { waitUntil: "networkidle0" });
  await win.page.waitForSelector(HEAD, { visible: true });
  return win;
}

// Every visible link/button/field that the chat head's circle overlaps (the chat head excluded).
const coveredBy = (page) => page.evaluate((headSelector) => {
  const head = document.querySelector(headSelector);
  const h = head.getBoundingClientRect();
  const hits = [];
  for (const el of document.querySelectorAll("a, button, input, textarea, select, [tabindex='0']")) {
    if (el === head || head.contains(el)) continue;
    const r = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    if (!r.width || !r.height || style.visibility === "hidden" || el.closest("[aria-hidden='true'], .sr-only")) continue;
    // What is really drawn there (a link scrolled under a sticky header does not count).
    const x = Math.min(Math.max(h.left + h.width / 2, r.left + 1), r.right - 1);
    const y = Math.min(Math.max(h.top + h.height / 2, r.top + 1), r.bottom - 1);
    const overlaps = r.left < h.right && r.right > h.left && r.top < h.bottom && r.bottom > h.top;
    if (overlaps && (document.elementFromPoint(x, y) === head || head.contains(document.elementFromPoint(x, y)))) {
      hits.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40)}"`);
    }
  }
  return hits;
}, HEAD);

const PAGES = [["/", null], ["/opportunities", null], [() => `/opportunities/${opportunityId}`, null], ["/pricing", null],
  ["/guidance", null], ["/destinations/Germany", null], ["/community", null], ["/services", null], ["/services/medical", null],
  // Every page in the student menu.
  ...["/dashboard", "/recommendations", "/saved", "/alerts", "/applications", "/consultations", "/cost-planner",
    "/interview-practice", "/document-studio", "/orders", "/notifications", "/settings", "/support"].map((path) => [path, "student"])];

// Desktop: checked at the top and the end of each page. Phones: right after opening (the chat head
// steps aside when something tappable is under it), while reading (after scrolling down, when it
// slides away) and at the end (when it is back, above the footer space).
for (const [width, height, label] of [[390, 844, "phone"], [1440, 900, "desktop"]]) {
  test(`${label}: the chat head covers no button or link at the top, while reading or at the end of any page`, async () => {
    const covered = [];
    for (const [route, who] of PAGES) {
      const path = typeof route === "function" ? route() : route;
      const { page, context, problems } = await open(path, { width, height, who: who && student });
      if (label === "phone") {
        await new Promise((r) => setTimeout(r, 1000));
        covered.push(...(await coveredBy(page)).map((hit) => `${path} (top): ${hit}`));
        await page.evaluate(async () => { for (let i = 0; i < 6; i++) { window.scrollBy(0, 60); await new Promise((r) => setTimeout(r, 30)); } });
        await new Promise((r) => setTimeout(r, 300));
      }
      covered.push(...(await coveredBy(page)).map((hit) => `${path} (${label === "phone" ? "reading" : "top"}): ${hit}`));
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await new Promise((r) => setTimeout(r, 300));
      covered.push(...(await coveredBy(page)).map((hit) => `${path} (bottom): ${hit}`));
      assert.deepEqual(problems, [], `${path}: ${problems.join("; ")}`);
      await context.close();
    }
    assert.deepEqual(covered, []);
  });
}

test("phone: the chat head slides away while scrolling down and comes back when scrolling up", async () => {
  const { page, context } = await open("/opportunities", { width: 390, height: 844 });
  // Near the end of the page, where the footer leaves the chat head's corner free (at the top a
  // listing's Save button is under it, so it rightly steps aside there).
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight - window.innerHeight - 360));
  await new Promise((r) => setTimeout(r, 300));
  await page.evaluate(async () => { for (let i = 0; i < 5; i++) { window.scrollBy(0, 60); await new Promise((r) => setTimeout(r, 30)); } });
  await page.waitForFunction((sel) => getComputedStyle(document.querySelector(sel)).pointerEvents === "none", {}, HEAD);
  await page.evaluate(() => window.scrollBy(0, -10));
  await page.waitForFunction((sel) => getComputedStyle(document.querySelector(sel)).pointerEvents !== "none", {}, HEAD);
  await context.close();
});

test("phone: on an opportunity the chat head sits above the Apply bar", async () => {
  const { page, context } = await open(`/opportunities/${opportunityId}`, { width: 390, height: 844 });
  // Measure once it is in place: on a slow computer it can still be sliding in (or briefly step
  // aside while the page finishes loading). If it never settles, say what is under it.
  await page.waitForFunction((sel) => {
    const s = getComputedStyle(document.querySelector(sel));
    return s.pointerEvents !== "none" && s.opacity === "1" && (s.translate === "none" || s.translate === "0px");
  }, { timeout: 8000 }, HEAD).catch(async () => {
    const under = await page.evaluate((sel) => {
      const r = document.querySelector(sel).getBoundingClientRect();
      return document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).slice(0, 5).map((e) => `${e.tagName} ${String(e.className).slice(0, 40)}`).join(" | ");
    }, HEAD);
    assert.fail(`the chat head stayed out of the way on an opportunity page; under it: ${under}`);
  });
  await new Promise((r) => setTimeout(r, 400)); // let the slide finish
  const gap = await page.evaluate((headSelector) => {
    const head = document.querySelector(headSelector).getBoundingClientRect();
    const bar = [...document.querySelectorAll("div.fixed.inset-x-0.bottom-0")][0].getBoundingClientRect();
    return bar.top - head.bottom;
  }, HEAD);
  assert.ok(gap >= 8, `the chat head should end above the Apply bar (gap ${gap}px)`);
  await context.close();
});

test("phone: the window fills the screen; a student gets a real Demo answer; closing gives the page back", async () => {
  const { page, context, problems } = await open("/opportunities", { width: 390, height: 844, who: student });
  // At the end of the page the chat head's corner is free (at the top it steps aside for a Save button).
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForFunction((sel) => getComputedStyle(document.querySelector(sel)).pointerEvents !== "none", {}, HEAD);
  await new Promise((r) => setTimeout(r, 400)); // let it finish sliding back in
  await page.click(HEAD);
  const dialog = await page.waitForSelector('[role="dialog"]', { visible: true });
  const box = await dialog.boundingBox();
  assert.deepEqual([box.x, box.y, Math.round(box.width), Math.round(box.height)], [0, 0, 390, 844]);
  assert.equal(await page.$eval("body", (b) => getComputedStyle(b).overflow), "hidden"); // the page behind stays still

  // A starting prompt, answered by the real backend's demo guide from the real database.
  const [button] = await page.$$("xpath/.//button[normalize-space()='Explore study destinations']");
  await button.click();
  await page.waitForFunction(() => document.querySelector('[role="dialog"] a[href="/destinations/Germany"]'));
  const text = await page.$eval('[role="dialog"] [role="log"]', (el) => el.textContent);
  assert.match(text, /Germany: 1 opportunity/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);

  await page.click('button[aria-label="Close chat"]');
  await page.waitForSelector('[role="dialog"]', { hidden: true });
  assert.notEqual(await page.$eval("body", (b) => getComputedStyle(b).overflow), "hidden");
  assert.deepEqual(problems, []);
  await context.close();
});

for (const dark of [false, true]) {
  test(`desktop (${dark ? "dark" : "light"} mode): the open chat window meets WCAG 2.1 AA, including colour contrast`, async () => {
    const { page, context } = await open("/opportunities", { width: 1440, height: 900, who: student, dark, axe: true });
    await page.click(HEAD);
    await page.waitForSelector('[role="dialog"]', { visible: true });
    await page.waitForFunction(() => /Explore study destinations/.test(document.querySelector('[role="dialog"]').textContent));
    const box = await (await page.$('[role="dialog"]')).boundingBox();
    assert.ok(box.width <= 400 && box.x + box.width <= 1440 - 16, "a window at the bottom right, not full screen");
    await new Promise((r) => setTimeout(r, 300)); // the opening animation
    await page.addScriptTag({ content: axeSource });
    const violations = await page.evaluate(async (tags) => {
      const result = await window.axe.run('[role="dialog"]', { runOnly: { type: "tag", values: tags }, resultTypes: ["violations"] });
      return result.violations.map((v) => `${v.id}: ${v.help} :: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(", ")}`);
    }, TAGS);
    assert.deepEqual(violations, []);
    await context.close();
  });
}
