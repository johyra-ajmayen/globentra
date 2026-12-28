// The community in a real browser, on a phone: a question opens in place when its title is
// tapped, the answers and folded replies show inside the card, a reply can be written without
// leaving the list, and the opened card still fits the screen and passes the accessibility check.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { startStack, stopStack, openWindow, url } from "../stack.js";
import { createUser, clearDatabase } from "../../backend/tests/helpers.js";

const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
let student, questionId;

before(async () => {
  await startStack();
  await clearDatabase();
  const { default: CommunityPost } = await import("../../backend/src/models/communityPost.js");
  const { default: CommunityAnswer } = await import("../../backend/src/models/communityAnswer.js");
  const writer = await createUser();
  const alumna = await createUser();
  student = await createUser();
  const now = new Date();
  const question = await CommunityPost.create({
    kind: "question", author: writer.user._id, title: "How long did the German student visa take?",
    body: "I have my admission letter from TU Munich. How many weeks did the visa take for you in Dhaka?",
    country: "Germany", status: "published", publishedAt: now,
  });
  questionId = String(question._id);
  const answer = await CommunityAnswer.create({
    post: question._id, author: alumna.user._id, body: "About five weeks. Book the embassy appointment as early as you can.", status: "published", publishedAt: now,
  });
  await CommunityAnswer.create({ post: question._id, parent: answer._id, author: writer.user._id, body: "Thank you, that helps a lot.", status: "published", publishedAt: now });
});
after(stopStack);

test("on a phone, a question opens in place, its replies unfold, and a reply can be written there", async () => {
  const { page, context, problems } = await openWindow({ width: 360, height: 800 });
  await page.setBypassCSP(true); // only so the accessibility checker can be added to the page
  await page.evaluateOnNewDocument((token) => localStorage.setItem("globentra_token", token), student.auth.slice(7));
  await page.goto(url("/community"), { waitUntil: "networkidle0" });
  const clickButton = (text) => page.evaluate((label) => {
    const button = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === label);
    if (!button) throw new Error(`No button "${label}"`);
    button.click();
  }, text);

  // Tap the post's text (not the title): the whole card opens it.
  await page.evaluate(() => [...document.querySelectorAll("li p")].find((p) => p.textContent.includes("I have my admission letter")).click());
  await page.waitForFunction(() => document.body.innerText.includes("About five weeks"));
  assert.equal(await page.$eval(`a[href="/community/${questionId}"]`, (a) => a.textContent.trim()), "Open full page");

  // The reply is folded away until tapped.
  assert.equal(await page.evaluate(() => document.body.innerText.includes("Thank you, that helps a lot.")), false);
  await clickButton("View 1 reply");
  await page.waitForFunction(() => document.body.innerText.includes("Thank you, that helps a lot."));

  // The opened card fits the phone screen and passes the WCAG 2.1 AA check.
  const width = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, screen: document.documentElement.clientWidth }));
  assert.ok(width.page <= width.screen, `the page is ${width.page}px wide on a ${width.screen}px screen`);
  await page.addScriptTag({ content: axeSource });
  const violations = await page.evaluate(async () => {
    const result = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }, resultTypes: ["violations"] });
    return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
  });
  assert.deepEqual(violations, []);

  // Reply inside the card. This student has not confirmed their email, so it waits for a check.
  await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.textContent.trim() === "Reply")[0].click());
  await page.waitForSelector("textarea");
  await page.type("form textarea", "Did you need a blocked account first?");
  await clickButton("Post reply");
  await page.waitForFunction(() => document.body.innerText.includes("will appear once our team has checked it"));
  assert.equal(new URL(page.url()).pathname, "/community");
  assert.deepEqual(problems, []);
  await context.close();
});
