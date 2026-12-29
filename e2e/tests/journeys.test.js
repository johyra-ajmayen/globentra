// End-to-end journeys: the real website, the real backend, a real browser (Module 26).
// Run with: cd e2e && npm run build-site && npm test
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startStack, stopStack, openWindow, url } from "../stack.js";
import { createUser, clearDatabase } from "../../backend/tests/helpers.js";

let Opportunity, User, SavedOpportunity, Application, DocumentRequest, getMockOutbox;
let admin, opportunity;

before(async () => {
  await startStack();
  ({ default: Opportunity } = await import("../../backend/src/models/opportunity.js"));
  ({ default: User } = await import("../../backend/src/models/user.js"));
  ({ default: SavedOpportunity } = await import("../../backend/src/models/savedOpportunity.js"));
  ({ default: Application } = await import("../../backend/src/models/application.js"));
  ({ default: DocumentRequest } = await import("../../backend/src/models/documentRequest.js"));
  ({ getMockOutbox } = await import("../../backend/src/utils/email.js"));
  await clearDatabase();
  admin = await createUser({ role: "admin" });
  opportunity = await Opportunity.create({
    title: "DAAD Master Scholarship", type: "scholarship", country: "Germany", status: "published",
    organization: "DAAD", description: "A fully funded master's scholarship used by the end-to-end tests.",
    officialLink: "https://example.com/daad", degreeLevels: ["master"], fundingType: "fully-funded",
    requiredDocuments: ["CV", "Statement of purpose"], deadline: new Date(Date.now() + 40 * 86400000),
    verified: true, lastVerifiedAt: new Date(),
  });
});
after(stopStack);

// Small helpers for driving the page by what people see (labels, button text).
const byText = (page, selector, text, { enabled = false } = {}) =>
  page.waitForFunction(
    (sel, txt, mustBeEnabled) => [...document.querySelectorAll(sel)]
      .find((el) => el.textContent.trim().includes(txt) && !(mustBeEnabled && el.disabled)),
    {}, selector, text, enabled
  ).then((handle) => handle.asElement());
// Waits until the element is enabled: some buttons are briefly disabled while the page checks
// something (e.g. "Track my application" right after signing in), and a click then does nothing.
async function click(page, selector, text) {
  const el = await byText(page, selector, text, { enabled: true });
  await el.click();
}
async function fill(page, labelText, value) {
  const id = await page.waitForFunction(
    (txt) => [...document.querySelectorAll("label")].find((l) => l.textContent.trim().startsWith(txt))?.htmlFor,
    {}, labelText
  ).then((h) => h.jsonValue());
  await page.type(`[id="${id}"]`, value);
}
// Paying goes through SSLCommerz. Here SSLCommerz is FAKED inside the test (nothing reaches the
// real one): the backend's gateway calls answer like SSLCommerz would, and the browser's visit to
// SSLCommerz's payment page is answered with "paid", sending it back to our return address,
// exactly where SSLCommerz sends a customer after paying.
const FAKE_PAGE = "https://sandbox.sslcommerz.com/EasyCheckOut/e2e";
const fakedPages = new WeakSet();
let session = null; // the latest payment session the fake SSLCommerz opened
async function fakeSslcommerz(page) {
  const { gateway } = await import("../../backend/src/utils/sslcommerz.js");
  gateway.createSession = async (fields) => { session = fields; return { status: "SUCCESS", GatewayPageURL: FAKE_PAGE }; };
  gateway.validate = async (valId) => ({
    status: "VALID", val_id: valId, tran_id: session.tran_id, amount: session.total_amount, currency: session.currency,
    bank_tran_id: "BANK-E2E", card_type: "BKASH-BKash", risk_level: "0",
  });
  if (fakedPages.has(page)) return;
  fakedPages.add(page);
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    if (req.url().startsWith(FAKE_PAGE)) {
      return req.respond({ status: 302, headers: { location: `${session.success_url}&val_id=VAL-E2E` } });
    }
    return req.continue();
  });
}
// On the checkout page: billing details, then "Pay ... securely" -> SSLCommerz -> back, paid.
async function payWithSslcommerz(page) {
  await fakeSslcommerz(page);
  await fill(page, "Mobile number", "01712345678");
  await fill(page, "City", "Dhaka");
  await fill(page, "Address", "House 12, Road 5, Dhanmondi");
  await fill(page, "Postcode", "1209");
  // The Refund Policy summary: "Pay" waits until "I have read and agree" is ticked.
  await page.click("section[aria-labelledby=refund-summary-title] input[type=checkbox]");
  await click(page, "button", "securely");
  await page.waitForFunction(() => location.pathname.startsWith("/checkout/") && location.search.includes("payment=success"));
  await byText(page, "[role=status]", "Payment received");
}
const textOf = (page) => page.evaluate(() => document.body.innerText);
// Waits (up to 5 s) until a check about the database is true; slow computers need a moment.
async function until(check, ms = 5000) {
  const end = Date.now() + ms;
  while (!(await check())) {
    if (Date.now() > end) return;
    await new Promise((r) => setTimeout(r, 100));
  }
}

test("smoke: the homepage loads from the real build, with no errors or blocked requests", async () => {
  const { page, context, problems } = await openWindow();
  await page.goto(url("/"), { waitUntil: "networkidle0" });
  assert.equal(await page.title(), "GLOBENTRA — Your Gateway to Global Opportunities");
  // The published opportunity comes from the real backend (through CORS and the security policy):
  // its country is listed on the homepage, and tapping it shows the opportunity on that country's page.
  const germany = await page.waitForSelector('a[href="/destinations/Germany"]');
  await Promise.all([page.waitForFunction(() => location.pathname === "/destinations/Germany"), germany.click()]);
  await byText(page, "a", "DAAD Master Scholarship");
  assert.deepEqual(problems, []);
  await context.close();
});

test("search engines: an opportunity page describes itself, with no security-policy complaints", async () => {
  const { page, context, problems } = await openWindow();
  await page.goto(url(`/opportunities/${opportunity._id}`), { waitUntil: "networkidle0" });
  await page.waitForFunction(() => document.querySelector('meta[name="description"]')?.content.startsWith("A fully funded master's"));
  const crumbs = await page.evaluate(() => JSON.parse(document.getElementById("ld-breadcrumbs").textContent));
  assert.equal(crumbs.itemListElement[2].name, "DAAD Master Scholarship");
  assert.equal(await page.evaluate(() => document.querySelector('link[rel="canonical"]').href), url(`/opportunities/${opportunity._id}`));
  // The sitemap the backend serves lists this published opportunity.
  const sitemap = await (await fetch("http://localhost:5055/api/sitemap.xml")).text();
  assert.match(sitemap, new RegExp(`/opportunities/${opportunity._id}</loc>`));
  assert.deepEqual(problems, []);
  await context.close();
});

// ---------- one student, followed through the main journeys ----------
const STUDENT = { name: "Nadia Test", email: "nadia.e2e@test.local", password: "correct-horse-42" };
let student; // { page, context, problems } shared by the journeys below, in order

// Calls the real backend as the admin (the admin screens have their own smoke test below).
const asAdmin = (path, method, body) =>
  fetch(`http://localhost:5055/api${path}`, {
    method, headers: { "Content-Type": "application/json", Authorization: admin.auth }, body: JSON.stringify(body),
  }).then(async (res) => {
    const text = await res.text(); // read once (a response body can only be read one time)
    assert.ok(res.ok, `${method} ${path}: ${res.status} ${text}`);
    return JSON.parse(text);
  });
const waitForPath = (page, pathname) => page.waitForFunction((p) => location.pathname === p, {}, pathname);

test("journey: a visitor signs up from an opportunity, saves it and tracks the application", async () => {
  student = await openWindow();
  const { page } = student;
  await page.goto(url(`/opportunities/${opportunity._id}`), { waitUntil: "networkidle0" });
  await byText(page, "h1", "DAAD Master Scholarship");

  // Saving needs an account: the site sends the visitor to sign in, then back here.
  await click(page, "button", "Save for later");
  await waitForPath(page, "/login");
  await click(page, "button", "Create Account"); // the tab
  await fill(page, "Full name", STUDENT.name);
  await fill(page, "Email", STUDENT.email);
  await fill(page, "Password", STUDENT.password);
  await page.click("form button[type=submit]");

  // A new account first says what it needs help with; choosing Study abroad brings the short
  // study profile step, and saving it goes back to the opportunity.
  await waitForPath(page, "/welcome");
  await byText(page, "h1", "What do you need help with?");
  await click(page, "label", "Study abroad");
  await click(page, "button", "Continue");
  await page.waitForSelector("#sp-level");
  await page.select("#sp-level", "bachelor-done");
  await fill(page, "CGPA or grade", "3.4");
  await click(page, "button", "Save and continue");
  await waitForPath(page, `/opportunities/${opportunity._id}`);

  await click(page, "button", "Save for later");
  await byText(page, "button", "Saved");
  await click(page, "button", "Track my application");
  await byText(page, "a", "Tracking · open My Applications");

  // The backend really stored it all.
  const user = await User.findOne({ email: STUDENT.email }).lean();
  assert.equal(user.fullName, STUDENT.name);
  assert.equal(user.studyProfile.currentLevel, "bachelor-done");
  assert.equal(user.studyProfile.cgpa, 3.4);
  assert.ok(user.studyProfile.onboardedAt);
  assert.deepEqual(user.serviceInterests, ["study"]);
  assert.equal(await SavedOpportunity.countDocuments({ user: user._id }), 1);
  const app = await Application.findOne({ user: user._id }).lean();
  assert.equal(String(app.opportunity), String(opportunity._id));
  assert.deepEqual(app.checklist.map((c) => c.label), ["CV", "Statement of purpose"]);
  assert.ok(getMockOutbox().some((m) => m.to === STUDENT.email && /Verify/.test(m.subject))); // verification email

  await page.goto(url("/applications"), { waitUntil: "networkidle0" });
  await byText(page, "h3", "DAAD Master Scholarship");
  assert.doesNotMatch(await textOf(page), /\d+\/\d+ ready/); // the checklist count was removed from the cards
  assert.deepEqual(student.problems, []);
});

test("journey: a document request, the team asks a question, the student answers", async () => {
  const { page } = student;
  await page.goto(url("/document-studio"), { waitUntil: "networkidle0" });
  await click(page, "button", "New request");
  await click(page, "label", "Make One (Drafting)"); // no file needed for a new document
  await fill(page, "Request title", "My DAAD motivation letter");
  await click(page, "button", "Submit request");
  await byText(page, "h3", "My DAAD motivation letter");

  // The team (admin) asks for more information.
  const request = await DocumentRequest.findOne({ title: "My DAAD motivation letter" }).lean();
  assert.equal(request.status, "pending");
  await asAdmin(`/admin/document-requests/${request._id}`, "PUT", { status: "needs-info", adminFeedback: "Please add your study goals." });

  // The student sees it: the bell, the dashboard, and the reply form.
  await page.goto(url("/dashboard"), { waitUntil: "networkidle0" });
  await page.waitForSelector('button[aria-label^="Notifications, 1 unread"]');
  // "Your next steps" puts the question first, and its button opens the reply form.
  const firstStep = await byText(page, "section[aria-labelledby=next-steps] li", "Our team has a question about “My DAAD motivation letter”");
  await (await firstStep.$("a")).click();
  await waitForPath(page, "/document-studio");
  await byText(page, "p", "Please add your study goals.");
  await fill(page, "Your reply", "I want to study renewable energy and return to work in Bangladesh.");
  await click(page, "button", "Send reply");
  // The button first changes to "Sending…"; wait until the form is gone AND the server has saved it.
  await page.waitForFunction(() => !/Send reply|Sending…/.test(document.body.innerText));
  await until(async () => (await DocumentRequest.findById(request._id).lean()).status === "pending");

  const after = await DocumentRequest.findById(request._id).lean();
  assert.equal(after.status, "pending"); // back in the team's queue
  assert.equal(after.replies.length, 1);
  assert.deepEqual(student.problems, []);
});

test("journey: a paid service is paid through SSLCommerz", async () => {
  const { page } = student;
  await asAdmin("/admin/pricing/make", "PUT", { amount: 1500 });
  await page.goto(url("/document-studio"), { waitUntil: "networkidle0" });
  await click(page, "button", "New request");
  await click(page, "label", "Make One (Drafting)");
  await fill(page, "Request title", "My CV for Chevening");
  await byText(page, "span", "BDT 1,500"); // the price is shown before submitting
  await click(page, "button", "Submit & continue to payment");
  await page.waitForFunction(() => location.pathname.startsWith("/checkout/"));
  await payWithSslcommerz(page);

  await page.goto(url("/orders"), { waitUntil: "networkidle0" });
  await byText(page, "p", "My CV for Chevening");
  assert.match(await textOf(page), /Paid/);
  const paid = await DocumentRequest.findOne({ title: "My CV for Chevening" }).lean();
  assert.equal(paid.paymentStatus, "paid");
  assert.deepEqual(student.problems, []);
});

test("journey: a medical enquiry gets a reference, a team reply and an estimate, which is accepted and paid", async () => {
  const { default: ServiceInterest } = await import("../../backend/src/models/serviceInterest.js");
  const { page } = student;
  await page.goto(url("/services/medical"), { waitUntil: "networkidle0" });
  await fill(page, "What do you need?", "Knee surgery options for my mother in Chennai or Bangkok, please.");
  // The submit button of the form that holds the message (the text appears elsewhere too).
  await page.$eval("#sr-message", (el) => el.form.querySelector("button[type=submit]").click());
  await byText(page, "p", "Your reference is MED-");
  const entry = await ServiceInterest.findOne({ service: "medical" }).lean();
  assert.match(entry.reference, /^MED-\d{4}$/);
  assert.equal(entry.email, STUDENT.email); // prefilled from the account

  // The team replies and sends an estimate (the admin screens are covered by their own tests).
  await asAdmin(`/admin/service-waitlist/${entry._id}/messages`, "POST", { body: "Thank you. Could you share her latest X-ray report summary?" });
  await asAdmin(`/admin/service-waitlist/${entry._id}/quote`, "PUT", {
    title: "Hospital shortlist and appointment help", amount: 5000, includes: ["Three hospital options"], excludes: ["Hospital bills"],
  });

  // The customer sees both on My enquiries, replies, accepts, and pays the exact amount.
  await page.goto(url(`/enquiries/${entry.reference}`), { waitUntil: "networkidle0" });
  await byText(page, "p", "Could you share her latest X-ray report summary?");
  await fill(page, "Your reply", "Yes, I will send it this week.");
  await click(page, "button", "Send reply");
  await byText(page, "p", "Your reply was sent.");
  await click(page, "button", "Accept");
  await click(page, "dialog[open] button", "Accept");
  await click(page, "a", "Pay ৳5,000");
  await page.waitForFunction(() => location.pathname.startsWith("/checkout/"));
  await payWithSslcommerz(page);

  await until(async () => (await ServiceInterest.findById(entry._id).lean()).quote?.paymentStatus === "paid");
  const after = await ServiceInterest.findById(entry._id).lean();
  assert.equal(after.quote.status, "accepted");
  assert.equal(after.quote.paymentStatus, "paid");
  assert.equal(after.status, "in-progress");
  // The automatic acknowledgement, the team's reply, the customer's answer.
  assert.deepEqual(after.messages.map((m) => [m.from, Boolean(m.auto)]), [["team", true], ["team", false], ["customer", false]]);
  await page.goto(url(`/enquiries/${entry.reference}`), { waitUntil: "networkidle0" });
  await byText(page, "p", "Paid. Thank you!");
  assert.deepEqual(student.problems, []);
});

test("journey: Apply and pay for a study package, with a document; the team delivers the finished file", async () => {
  const { default: ServiceInterest } = await import("../../backend/src/models/serviceInterest.js");
  const { default: ServicePackage } = await import("../../backend/src/models/servicePackage.js");
  const { writeFileSync, mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const pkg = await ServicePackage.create({
    service: "study", title: "Scholarship application assistance", summary: "Help with one scholarship application from start to finish.",
    parts: [{ name: "Eligibility check", price: 2000 }, { name: "Essay editing", price: 6500 }], price: 8000, duration: "About 7 working days",
    requirements: ["Passport", "Transcripts"],
  });
  const { page } = student;

  // From the opportunity, to Pricing with the study packages first, to the Apply page.
  await page.goto(url(`/pricing?opportunity=${opportunity._id}#packages`), { waitUntil: "networkidle0" });
  await byText(page, "p", "Choose a package for help applying to DAAD Master Scholarship.");
  await click(page, `a[href="/packages/${pkg._id}/apply?opportunity=${opportunity._id}"]`, "Apply and pay");
  await waitForPath(page, `/packages/${pkg._id}/apply`);
  await byText(page, "h2", "Scholarship application assistance");
  // The goal starts as the opportunity's name.
  await page.waitForFunction(() => document.querySelector("#ap-target")?.value === "DAAD Master Scholarship");
  await fill(page, "Phone or WhatsApp number", "01712345678");
  await fill(page, "Highest qualification", "BSc in Computer Science");
  const dir = mkdtempSync(join(tmpdir(), "globentra-e2e-"));
  const transcript = join(dir, "transcript.pdf");
  writeFileSync(transcript, "%PDF-1.4 a transcript used by the end-to-end test");
  const input = await page.$("fieldset input[type=file]");
  await input.uploadFile(transcript);
  await fill(page, "What is this document?", "Transcript");
  await page.click("section[aria-labelledby=ap-refund] input[type=checkbox]");
  await click(page, "button", "Continue to payment");
  await page.waitForFunction(() => location.pathname.startsWith("/checkout/"));
  await payWithSslcommerz(page);

  await until(async () => (await ServiceInterest.findOne({ service: "study" }).lean())?.quote?.paymentStatus === "paid");
  const entry = await ServiceInterest.findOne({ service: "study" }).lean();
  assert.match(entry.reference, /^STU-\d{4}$/);
  assert.equal(entry.quote.amount, 8000);
  assert.equal(entry.application.opportunityTitle, "DAAD Master Scholarship");
  assert.equal(entry.application.education, "BSc in Computer Science");
  const upload = entry.messages.find((m) => m.from === "customer");
  assert.equal(upload.body, "Document: Transcript");
  assert.equal(upload.attachment.fileName, "transcript.pdf");

  // The team delivers the finished file (a message marked as a finished document).
  const form = new FormData();
  form.append("body", "Your scholarship essay is ready.");
  form.append("deliverable", "true");
  form.append("file", new Blob(["%PDF-1.4 the finished essay"], { type: "application/pdf" }), "final-essay.pdf");
  const sent = await fetch(`http://localhost:5055/api/admin/service-waitlist/${entry._id}/messages`, { method: "POST", headers: { Authorization: admin.auth }, body: form });
  assert.equal(sent.status, 201, await sent.text());

  // The customer sees the stage and downloads the finished document from My enquiries.
  await page.goto(url(`/enquiries/${entry.reference}`), { waitUntil: "networkidle0" });
  await byText(page, "h2", "Where your request is");
  await byText(page, "h2", "Your finished documents");
  await byText(page, "section[aria-labelledby=enq-finished] button", "final-essay.pdf");
  assert.deepEqual(student.problems, []);
});

test("journey: switching to Bangla sticks after a reload and is saved on the account", async () => {
  const { page } = student;
  await page.goto(url("/dashboard"), { waitUntil: "networkidle0" });
  await click(page, "button", "বাংলা");
  await byText(page, "h1", "আবার স্বাগতম");
  await page.reload({ waitUntil: "networkidle0" });
  assert.equal(await page.evaluate(() => document.documentElement.lang), "bn");
  await byText(page, "h1", "আবার স্বাগতম");
  // Saved on the account, so the server writes to this student in Bangla.
  await until(async () => (await User.findOne({ email: STUDENT.email }).lean()).language === "bn");
  assert.equal((await User.findOne({ email: STUDENT.email }).lean()).language, "bn");
  assert.deepEqual(student.problems, []);
  await student.context.close();
});

test("journey: a new device takes the account's language; a wrong password is explained in Bangla", async () => {
  const { page, context, problems } = await openWindow();
  await page.goto(url("/login"), { waitUntil: "networkidle0" });
  await click(page, "button", "বাংলা");
  await fill(page, "ইমেইল", STUDENT.email);
  await fill(page, "পাসওয়ার্ড", "not-the-password");
  await page.click("form button[type=submit]");
  await byText(page, "[role=alert]", "ইমেইল বা পাসওয়ার্ড ভুল");
  await context.close();

  // A brand-new device (no choice made there) signs in and gets Bangla from the account.
  const fresh = await openWindow();
  await fresh.page.goto(url("/login"), { waitUntil: "networkidle0" });
  await fill(fresh.page, "Email", STUDENT.email);
  await fill(fresh.page, "Password", STUDENT.password);
  await fresh.page.click("form button[type=submit]");
  await waitForPath(fresh.page, "/dashboard");
  await byText(fresh.page, "h1", "আবার স্বাগতম");
  assert.deepEqual([...problems, ...fresh.problems], []);
  await fresh.context.close();
});

test("admin smoke: the admin signs in and sees the dashboard and the review queue", async () => {
  const { page, context, problems } = await openWindow();
  await page.goto(url("/login"), { waitUntil: "networkidle0" });
  await fill(page, "Email", admin.user.email);
  await fill(page, "Password", admin.password);
  await page.click("form button[type=submit]");
  await waitForPath(page, "/admin");
  await byText(page, "h2", "At a glance");
  await page.goto(url("/admin/documents?tab=requests"), { waitUntil: "networkidle0" });
  await byText(page, "body", "My DAAD motivation letter");
  assert.deepEqual(problems, []);
  await context.close();
});

test("journey: a visitor writes through the Contact page; the admin reads it and marks it handled", async () => {
  // The admin has filled in the business details, so they show on the page and in the policies.
  await asAdmin("/admin/site-info", "PUT", {
    operatorName: "GLOBENTRA Education Services", email: "support@globentra.example", phone: "+880 1700-000000",
    address: "House 1, Road 2, Dhaka 1205",
  });
  const visitor = await openWindow();
  await visitor.page.goto(url("/contact"), { waitUntil: "networkidle0" });
  await byText(visitor.page, "a", "support@globentra.example");
  await fill(visitor.page, "Your name", "Rafi Ahmed");
  await fill(visitor.page, "Your email", "rafi@example.org");
  await fill(visitor.page, "Subject", "Refund question");
  await fill(visitor.page, "Message", "Can I get a refund before the review starts?");
  await click(visitor.page, "button", "Send message");
  await byText(visitor.page, "p", "reached our team");
  await visitor.page.goto(url("/refund-policy"), { waitUntil: "networkidle0" });
  assert.match(await textOf(visitor.page), /GLOBENTRA Education Services, House 1, Road 2, Dhaka 1205\. Email support@globentra\.example/);
  assert.deepEqual(visitor.problems, []);
  await visitor.context.close();

  const { page, context, problems } = await openWindow();
  await page.evaluateOnNewDocument((token) => localStorage.setItem("globentra_token", token), admin.auth.slice(7));
  await page.goto(url("/admin/messages"), { waitUntil: "networkidle0" });
  await click(page, "button", "Refund question");
  await byText(page, "p", "Can I get a refund before the review starts?");
  await click(page, "button", "Mark handled");
  await byText(page, "p", "No new messages");
  assert.deepEqual(problems, []);
  await context.close();
});
