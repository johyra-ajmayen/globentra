// Phone layouts in a real browser: no page may be wider than the screen (no sideways scrolling,
// nothing cut off), at the two most common small phone widths. Added after an audit found the
// top bar pushing the menu button off-screen on phones.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startStack, stopStack, openWindow, url } from "../stack.js";
import { createUser, clearDatabase } from "../../backend/tests/helpers.js";

let student, admin, opportunityId;

before(async () => {
  await startStack();
  await clearDatabase();
  const { default: Opportunity } = await import("../../backend/src/models/opportunity.js");
  const opp = await Opportunity.create({
    title: "Erasmus Mundus Joint Master in Sustainable Energy Systems Engineering", type: "scholarship", country: "Germany",
    status: "published", organization: "European Commission (Erasmus+)", description: "A fully funded joint master's programme used by the phone layout tests.",
    officialLink: "https://example.com/erasmus", degreeLevels: ["master"], fundingType: "fully-funded",
    requiredDocuments: ["CV", "Statement of purpose"], deadline: new Date(Date.now() + 30 * 86400000), verified: true, lastVerifiedAt: new Date(),
  });
  opportunityId = String(opp._id);
  student = await createUser();
  admin = await createUser({ role: "admin" });
});
after(stopStack);

const PAGES = [
  ["/", null], ["/opportunities", null], [() => `/opportunities/${opportunityId}`, null], ["/pricing", null], ["/about", null], ["/destinations/Germany", null], ["/contact", null],
  ["/document-templates", null], ["/guidance", null], ["/privacy", null], ["/login", null], ["/community", null],
  ["/dashboard", "student"], ["/applications", "student"], ["/saved", "student"], ["/document-studio", "student"],
  ["/orders", "student"], ["/assistant", "student"], ["/settings", "student"], ["/welcome", "student"], ["/recommendations", "student"], ["/notifications", "student"],
  ["/admin", "admin"], ["/admin/opportunities", "admin"], ["/admin/documents", "admin"], ["/admin/orders", "admin"],
  ["/admin/users", "admin"], ["/admin/messages", "admin"], ["/admin/site-info", "admin"],
  ["/community/new?kind=question", "student"], ["/admin/community", "admin"],
];

for (const width of [360, 390]) {
  test(`every main page fits a ${width}px phone screen`, async () => {
    const tooWide = [];
    for (const [route, who] of PAGES) {
      const path = typeof route === "function" ? route() : route;
      const { page, context, problems } = await openWindow({ width, height: 800 });
      const user = who === "student" ? student : who === "admin" ? admin : null;
      if (user) await page.evaluateOnNewDocument((token) => localStorage.setItem("globentra_token", token), user.auth.slice(7));
      await page.goto(url(path), { waitUntil: "networkidle0" });
      const result = await page.evaluate(() => {
        const screen = document.documentElement.clientWidth;
        const culprits = [...document.querySelectorAll("body *")]
          .filter((el) => getComputedStyle(el).position !== "fixed" && el.getBoundingClientRect().right > screen + 1)
          .slice(0, 3)
          .map((el) => `${el.tagName.toLowerCase()} "${(el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30)}"`);
        return { page: document.documentElement.scrollWidth, screen, culprits };
      });
      if (result.page > result.screen) tooWide.push(`${path} is ${result.page}px wide: ${result.culprits.join(", ")}`);
      assert.deepEqual(problems, [], `${path}: ${problems.join("; ")}`);
      await context.close();
    }
    assert.deepEqual(tooWide, []);
  });
}

test("on a phone, a signed-in student can reach the menu, the bell and the theme switch", async () => {
  const { page, context } = await openWindow({ width: 360, height: 800 });
  await page.evaluateOnNewDocument((token) => localStorage.setItem("globentra_token", token), student.auth.slice(7));
  await page.goto(url("/dashboard"), { waitUntil: "networkidle0" });
  const visible = (label) => page.evaluate((text) => {
    const el = [...document.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") || "").startsWith(text));
    if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.left >= 0 && r.right <= document.documentElement.clientWidth;
  }, label);
  assert.equal(await visible("Open menu"), true);
  assert.equal(await visible("Notifications"), true);
  await page.click('button[aria-label="Open menu"]');
  await page.waitForFunction(() => [...document.querySelectorAll("#mobile-menu button")].some((b) => /dark mode|light mode/i.test(b.textContent)));
  await context.close();
});
