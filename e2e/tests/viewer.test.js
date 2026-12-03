// Viewing private documents on screen, in a real browser with the real security policy:
// the student opens their own PDF and Word drafts, and the admin opens the same PDF from the
// review queue. Nothing may be blocked by the site's Content-Security-Policy.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startStack, stopStack, openWindow, url, API } from "../stack.js";
import { createUser, clearDatabase } from "../../backend/tests/helpers.js";

let student, admin;

// A tiny but real one-page PDF that says "GLOBENTRA test PDF".
function realPdf() {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    null, // the page text, below
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  const text = "BT /F1 28 Tf 72 760 Td (GLOBENTRA test PDF) Tj ET";
  objects[3] = `<< /Length ${text.length} >>\nstream\n${text}\nendstream`;
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((body, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${body}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const at of offsets) pdf += `${String(at).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1");
}

// Uploads a file as the student and submits a "check" request with it.
async function requestWithFile(buffer, fileName, type, title) {
  const form = new FormData();
  form.append("file", new Blob([buffer], { type }), fileName);
  const up = await fetch(`${API}/document-requests/upload`, { method: "POST", headers: { Authorization: student.auth }, body: form });
  const uploaded = await up.json();
  assert.ok(up.ok, JSON.stringify(uploaded));
  const res = await fetch(`${API}/document-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: student.auth },
    body: JSON.stringify({ serviceType: "check", title, userFile: { fileUrl: uploaded.fileUrl, fileName } }),
  });
  const body = await res.json();
  assert.ok(res.ok, JSON.stringify(body));
  return body.request;
}

async function signedInWindow(who) {
  const win = await openWindow();
  await win.page.evaluateOnNewDocument((token) => localStorage.setItem("globentra_token", token), who.auth.slice(7));
  return win;
}
const clickText = async (page, selector, text) => {
  const handle = await page.waitForFunction(
    (sel, txt) => [...document.querySelectorAll(sel)].find((el) => el.textContent.trim() === txt || el.getAttribute("aria-label") === txt),
    {}, selector, text
  );
  await handle.asElement().click();
};

before(async () => {
  await startStack();
  await clearDatabase();
  student = await createUser();
  admin = await createUser({ role: "admin" });
});
after(stopStack);

test("the student views their PDF draft on screen", async () => {
  await requestWithFile(realPdf(), "my-cv.pdf", "application/pdf", "My CV check");
  const { page, context, problems } = await signedInWindow(student);
  await page.goto(url("/document-studio?tab=requests"), { waitUntil: "networkidle0" });
  await clickText(page, "button", "Show details");
  await clickText(page, "button", "View");

  const frame = await page.waitForSelector('iframe[title="Preview of my-cv.pdf"]');
  assert.match(await frame.evaluate((f) => f.src), /^blob:/);
  await new Promise((r) => setTimeout(r, 1500)); // let the browser's PDF viewer start
  assert.deepEqual(problems, []); // e.g. no "Refused to frame" from the security policy
  // To look at it yourself: set VIEWER_SCREENSHOT to a file path before running the tests.
  if (process.env.VIEWER_SCREENSHOT) await page.screenshot({ path: process.env.VIEWER_SCREENSHOT });

  await clickText(page, "button", "Close the viewer");
  await page.waitForFunction(() => !document.querySelector("iframe[title^='Preview of']"));
  await context.close();
});

test("the student views a Word (.docx) draft drawn on the page", async () => {
  const { buildTemplateDocx } = await import("../../backend/src/utils/docxGenerator.js");
  const docx = buildTemplateDocx({
    title: "Statement of Purpose",
    sections: [{ heading: "Why this programme", lines: ["I want to study renewable energy in Germany."] }],
  });
  await requestWithFile(docx, "my-sop.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "My SOP check");
  const { page, context, problems } = await signedInWindow(student);
  await page.goto(url("/document-studio?tab=requests"), { waitUntil: "networkidle0" });
  // The newest request is first: open it.
  await clickText(page, "button", "Show details");
  await clickText(page, "button", "View");

  await page.waitForFunction(() => document.querySelector("dialog[open]")?.innerText.includes("I want to study renewable energy in Germany."), { timeout: 15000 });
  const dialogText = await page.evaluate(() => document.querySelector("dialog[open]").innerText);
  assert.match(dialogText, /Statement of Purpose/);
  assert.match(dialogText, /A preview: the layout may differ/);
  assert.deepEqual(problems, []);
  await context.close();
});

test("the admin views the student's PDF from the review queue", async () => {
  const { page, context, problems } = await signedInWindow(admin);
  await page.goto(url("/admin/documents?tab=requests"), { waitUntil: "networkidle0" });
  // The "Review" button on the row of "My CV check" opens the review window.
  const review = await page.waitForFunction(() =>
    [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Review" && b.closest("li, tr")?.innerText.includes("My CV check")));
  await review.asElement().click();
  await clickText(page, "button", "View");
  const frame = await page.waitForSelector('iframe[title="Preview of my-cv.pdf"]');
  assert.match(await frame.evaluate((f) => f.src), /^blob:/);
  await new Promise((r) => setTimeout(r, 1000));
  assert.deepEqual(problems, []);
  await context.close();
});

// ---------- Templates: tap a card to see its details and the template itself ----------
test("tapping a template card shows its details and a preview, for a visitor and an admin", async () => {
  const { writePublicUpload } = await import("../../backend/tests/helpers.js");
  const { buildTemplateDocx } = await import("../../backend/src/utils/docxGenerator.js");
  const { default: DocumentTemplate } = await import("../../backend/src/models/documentTemplate.js");
  const docx = buildTemplateDocx({
    title: "Academic CV",
    sections: [{ heading: "Education", lines: ["MSc Renewable Energy, 2027 (expected)"] }],
  });
  const fileUrl = writePublicUpload(`e2e-cv-${Date.now()}.docx`, docx);
  await DocumentTemplate.create({
    title: "Academic CV Template", slug: `academic-cv-${Date.now()}`, description: "A clean academic CV for scholarship applications.",
    documentType: "cv", purpose: "scholarship", fileUrl, fileName: "academic-cv.docx", fileSize: docx.length,
    fileType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    guidelines: ["List your newest degree first"], isActive: true,
  });

  // A visitor taps the card's description (not the title or a button).
  const visitor = await openWindow({ width: 390, height: 844 }); // a phone
  await visitor.page.goto(url("/document-templates"), { waitUntil: "networkidle0" });
  const description = await visitor.page.waitForFunction(() =>
    [...document.querySelectorAll("li p")].find((p) => p.textContent.includes("A clean academic CV")));
  await description.asElement().click();
  await visitor.page.waitForFunction(() => document.querySelector("dialog[open]")?.innerText.includes("MSc Renewable Energy, 2027 (expected)"), { timeout: 15000 });
  const text = await visitor.page.evaluate(() => document.querySelector("dialog[open]").innerText);
  assert.match(text, /List your newest degree first/);
  assert.match(text, /About this template/i); // shown in capitals
  assert.deepEqual(visitor.problems, []);
  if (process.env.TEMPLATE_SCREENSHOT) await visitor.page.screenshot({ path: process.env.TEMPLATE_SCREENSHOT });
  await visitor.context.close();

  // The admin taps the row in Admin -> Documents.
  const { page, context, problems } = await signedInWindow(admin);
  await page.goto(url("/admin/documents"), { waitUntil: "networkidle0" });
  const row = await page.waitForFunction(() =>
    [...document.querySelectorAll("li")].find((li) => li.innerText.includes("Academic CV Template") && li.querySelector("p")));
  const box = await row.asElement().boundingBox();
  await page.mouse.click(box.x + box.width * 0.4, box.y + box.height - 8); // the lower part of the row, away from the buttons
  await page.waitForFunction(() => document.querySelector("dialog[open]")?.innerText.includes("MSc Renewable Energy"), { timeout: 15000 });
  assert.ok(await page.evaluate(() => [...document.querySelectorAll("dialog[open] button")].some((b) => b.textContent.trim() === "Edit")));
  assert.deepEqual(problems, []);
  await context.close();
});
