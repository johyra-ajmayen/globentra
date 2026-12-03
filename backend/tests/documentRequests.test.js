// Document Studio requests: ownership, private files, downloads and admin reviews.
// Many of these tests protect the Module 1 security fixes from coming back.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  startTestApp, stopTestApp, clearDatabase, createUser,
  attachPdf, asBuffer, fakePdf, storedFileExists, writePublicUpload,
} from "./helpers.js";

let app, DocumentTemplate, DocumentRequest;
before(async () => {
  app = await startTestApp();
  ({ default: DocumentTemplate } = await import("../src/models/documentTemplate.js"));
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

// ---------- small helpers ----------
const uploadDraft = (who) =>
  attachPdf(request(app).post("/api/document-requests/upload").set("Authorization", who.auth));
const uploadReturnedFile = (who) =>
  attachPdf(request(app).post("/api/admin/document-requests/upload").set("Authorization", who.auth), "fixed.pdf");
const submit = (who, body) =>
  request(app).post("/api/document-requests").set("Authorization", who.auth).send({ serviceType: "check", title: "My CV", ...body });
const download = (who, id, kind = "draft") => {
  const req = asBuffer(request(app).get(`/api/document-requests/${id}/files/${kind}`));
  return who ? req.set("Authorization", who.auth) : req;
};

// Uploads a draft for `who` and submits a request with it. Returns { id, fileUrl }.
async function createRequestWithDraft(who) {
  const up = await uploadDraft(who);
  const res = await submit(who, { userFile: { fileUrl: up.body.fileUrl, fileName: "draft.pdf" } });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return { id: res.body.request._id, fileUrl: up.body.fileUrl };
}

// ---------- uploads ----------
test("applicant uploads go to private storage, never the public folder", async () => {
  const a = await createUser();
  const res = await uploadDraft(a);
  assert.equal(res.status, 201);
  assert.match(res.body.fileUrl, new RegExp(`^/private/${a.user._id}-`));
  assert.ok(storedFileExists(res.body.fileUrl));

  const fileName = res.body.fileUrl.split("/").pop();
  assert.equal((await request(app).get(`/uploads/${fileName}`)).status, 404);
  assert.equal((await request(app).get(`/private/${fileName}`)).status, 404);
});

test("uploads need a login and only accept PDF/DOC/DOCX", async () => {
  assert.equal((await attachPdf(request(app).post("/api/document-requests/upload"))).status, 401);
  const a = await createUser();
  const res = await request(app).post("/api/document-requests/upload").set("Authorization", a.auth)
    .attach("file", Buffer.from("MZ fake program"), { filename: "virus.exe", contentType: "application/octet-stream" });
  assert.equal(res.status, 400);
});

test("each user may upload 20 files per hour; the 21st is refused", async () => {
  const a = await createUser();
  const statuses = [];
  for (let i = 0; i < 21; i++) statuses.push((await uploadDraft(a)).status);
  assert.deepEqual(statuses.slice(0, 20), Array(20).fill(201));
  assert.equal(statuses[20], 429);

  // The limit is per user, so someone else is not affected.
  const b = await createUser();
  assert.equal((await uploadDraft(b)).status, 201);
});

// ---------- submitting ----------
test("SECURITY: a request cannot point at a public template file", async () => {
  const a = await createUser();
  const fileUrl = writePublicUpload("template.pdf");
  await DocumentTemplate.create({ title: "CV template", slug: "cv", fileUrl, fileName: "template.pdf" });
  const res = await submit(a, { userFile: { fileUrl, fileName: "x.pdf", fileSize: 1, fileType: "application/pdf" } });
  assert.equal(res.status, 400);
});

test("SECURITY: a request cannot use another user's private file", async () => {
  const a = await createUser();
  const b = await createUser();
  const bUpload = await uploadDraft(b);
  const res = await submit(a, { userFile: { fileUrl: bUpload.body.fileUrl, fileName: "b.pdf" } });
  assert.equal(res.status, 400);
});

test("own file is accepted, and its size and type are read from the real file", async () => {
  const a = await createUser();
  const up = await uploadDraft(a);
  const res = await submit(a, {
    userFile: { fileUrl: up.body.fileUrl, fileName: "draft.pdf", fileSize: 999999, fileType: "text/evil" },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.request.userFile.fileSize, fakePdf.length);
  assert.equal(res.body.request.userFile.fileType, "application/pdf");
  assert.equal(res.body.request.status, "pending");
});

test("check and correction need a file; make-one does not", async () => {
  const a = await createUser();
  assert.equal((await submit(a, { serviceType: "correction" })).status, 400);
  assert.equal((await submit(a, { serviceType: "make", userNotes: "Please draft my SOP" })).status, 201);
});

// ---------- privacy between users ----------
test("users only ever see their own requests", async () => {
  const a = await createUser();
  const b = await createUser();
  const { id } = await createRequestWithDraft(a);

  const bList = await request(app).get("/api/document-requests").set("Authorization", b.auth);
  assert.equal(bList.body.total, 0);
  assert.equal((await request(app).get(`/api/document-requests/${id}`).set("Authorization", b.auth)).status, 404);
  assert.equal((await request(app).delete(`/api/document-requests/${id}`).set("Authorization", b.auth)).status, 404);

  const aList = await request(app).get("/api/document-requests").set("Authorization", a.auth);
  assert.equal(aList.body.total, 1);
});

test("private drafts can be downloaded only by the owner and admins", async () => {
  const a = await createUser();
  const b = await createUser();
  const admin = await createUser({ role: "admin" });
  const { id } = await createRequestWithDraft(a);

  assert.equal((await download(null, id)).status, 401);
  assert.equal((await download(b, id)).status, 404);

  const own = await download(a, id);
  assert.equal(own.status, 200);
  assert.equal(Buffer.compare(own.body, fakePdf), 0);
  assert.equal(own.headers["cache-control"], "private, no-store");

  assert.equal((await download(admin, id)).status, 200);
  assert.equal((await download(a, id, "nonsense")).status, 404);
});

// ---------- admin reviews ----------
test("admins return files through private storage and only their own uploads are accepted", async () => {
  const a = await createUser();
  const b = await createUser();
  const admin = await createUser({ role: "admin" });
  const { id } = await createRequestWithDraft(a);
  const bUpload = await uploadDraft(b);
  const review = (body) => request(app).put(`/api/admin/document-requests/${id}`).set("Authorization", admin.auth).send(body);

  // Pointing a review at another applicant's private draft would leak it: refused.
  assert.equal((await review({ correctedFile: { fileUrl: bUpload.body.fileUrl, fileName: "b.pdf" } })).status, 400);

  const returned = await uploadReturnedFile(admin);
  assert.equal(returned.status, 201);
  assert.match(returned.body.fileUrl, new RegExp(`^/private/${admin.user._id}-`));

  const saved = await review({
    status: "completed", score: 82, adminFeedback: "Strong draft",
    checklist: [{ label: "Clear structure", passed: true }],
    correctedFile: { fileUrl: returned.body.fileUrl, fileName: "fixed.pdf" },
  });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.equal(saved.body.request.score, 82);

  // Saving again with the same file (as the admin form does) keeps working.
  const again = await review({ adminFeedback: "Strong draft!", correctedFile: { fileUrl: returned.body.fileUrl, fileName: "fixed.pdf" } });
  assert.equal(again.status, 200);

  assert.equal((await download(a, id, "corrected")).status, 200);
  assert.equal((await download(b, id, "corrected")).status, 404);
});

test("replacing a returned file removes the old one", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  const { id } = await createRequestWithDraft(a);
  const first = await uploadReturnedFile(admin);
  const second = await uploadReturnedFile(admin);
  const review = (fileUrl) => request(app).put(`/api/admin/document-requests/${id}`)
    .set("Authorization", admin.auth).send({ correctedFile: { fileUrl, fileName: "fixed.pdf" } });

  assert.equal((await review(first.body.fileUrl)).status, 200);
  assert.equal((await review(second.body.fileUrl)).status, 200);
  assert.equal(storedFileExists(first.body.fileUrl), false);
  assert.equal(storedFileExists(second.body.fileUrl), true);
});

// ---------- cancelling ----------
test("cancelling a pending request deletes only the owner's own files", async () => {
  const a = await createUser();
  const b = await createUser();
  const { id, fileUrl } = await createRequestWithDraft(a);
  const bUpload = await uploadDraft(b);

  const res = await request(app).delete(`/api/document-requests/${id}`).set("Authorization", a.auth);
  assert.equal(res.status, 200);
  assert.equal(storedFileExists(fileUrl), false);
  assert.equal(storedFileExists(bUpload.body.fileUrl), true);
});

test("SECURITY: cancelling an old record that points at a template keeps the template file", async () => {
  const a = await createUser();
  const fileUrl = writePublicUpload("template.pdf");
  await DocumentTemplate.create({ title: "CV template", slug: "cv", fileUrl, fileName: "template.pdf" });
  // Simulates a record created by the old bug, before Module 1.
  const old = await DocumentRequest.create({ user: a.user._id, serviceType: "check", title: "Old", userFile: { fileUrl, fileName: "x.pdf" } });

  const res = await request(app).delete(`/api/document-requests/${old._id}`).set("Authorization", a.auth);
  assert.equal(res.status, 200);
  assert.equal(storedFileExists(fileUrl), true);
});

test("requests that are no longer pending cannot be cancelled", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  const { id } = await createRequestWithDraft(a);
  await request(app).put(`/api/admin/document-requests/${id}`).set("Authorization", admin.auth).send({ status: "in-review" });
  const res = await request(app).delete(`/api/document-requests/${id}`).set("Authorization", a.auth);
  assert.equal(res.status, 400);
});

// ---------- replying to "needs-info" ----------
const reply = (who, id, body) =>
  request(app).post(`/api/document-requests/${id}/reply`).set("Authorization", who.auth).send(body);
const setStatus = (admin, id, status) =>
  request(app).put(`/api/admin/document-requests/${id}`).set("Authorization", admin.auth).send({ status });

test("replying is only possible while the team is asking for more information", async () => {
  const a = await createUser();
  const { id } = await createRequestWithDraft(a);
  const res = await reply(a, id, { message: "Here is more detail" });
  assert.equal(res.status, 400); // still "pending"
});

test("the owner can reply to needs-info; the request goes back to pending", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  const { id } = await createRequestWithDraft(a);
  await setStatus(admin, id, "needs-info").expect(200);

  const res = await reply(a, id, { message: "My target is the DAAD scholarship, 1000 words." });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.request.status, "pending");
  assert.equal(res.body.request.replies.length, 1);
  assert.equal(res.body.request.replies[0].replacedFile, false);
  assert.ok(res.body.request.replies[0].createdAt);

  // The admin sees the reply in the review.
  const adminView = await request(app).get(`/api/admin/document-requests/${id}`).set("Authorization", admin.auth);
  assert.equal(adminView.body.request.replies[0].message, "My target is the DAAD scholarship, 1000 words.");
});

test("another user cannot reply, and empty replies are refused", async () => {
  const a = await createUser();
  const b = await createUser();
  const admin = await createUser({ role: "admin" });
  const { id } = await createRequestWithDraft(a);
  await setStatus(admin, id, "needs-info").expect(200);

  assert.equal((await reply(b, id, { message: "Not my request" })).status, 404);
  assert.equal((await reply(a, id, { message: " " })).status, 400);
});

test("a reply can replace the draft; the old draft is deleted", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  const { id, fileUrl: oldDraft } = await createRequestWithDraft(a);
  await setStatus(admin, id, "needs-info").expect(200);

  const newUpload = await uploadDraft(a);
  const res = await reply(a, id, { message: "Updated version attached", userFile: { fileUrl: newUpload.body.fileUrl, fileName: "v2.pdf" } });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.request.userFile.fileUrl, newUpload.body.fileUrl);
  assert.equal(res.body.request.userFile.fileName, "v2.pdf");
  assert.equal(res.body.request.replies[0].replacedFile, true);
  assert.equal(storedFileExists(oldDraft), false);
  assert.equal(storedFileExists(newUpload.body.fileUrl), true);
});

test("SECURITY: a reply cannot attach another user's private file", async () => {
  const a = await createUser();
  const b = await createUser();
  const admin = await createUser({ role: "admin" });
  const { id, fileUrl } = await createRequestWithDraft(a);
  await setStatus(admin, id, "needs-info").expect(200);
  const bUpload = await uploadDraft(b);

  const res = await reply(a, id, { message: "Take this", userFile: { fileUrl: bUpload.body.fileUrl, fileName: "b.pdf" } });
  assert.equal(res.status, 400);
  assert.equal(storedFileExists(fileUrl), true); // own draft untouched
});

test("users cannot change their replies through the admin review route", async () => {
  const a = await createUser();
  const { id } = await createRequestWithDraft(a);
  const res = await request(app).put(`/api/admin/document-requests/${id}`).set("Authorization", a.auth).send({ status: "completed" });
  assert.equal(res.status, 403);
});

// ---------- "My Requests": summary, filters and order (friendlier Document Studio) ----------
test("my requests: action-needed first, a summary per group, and filters", async () => {
  const me = await createUser();
  const other = await createUser();
  const make = (who, title, extra = {}) => DocumentRequest.create({
    user: who.user._id, serviceType: "make", documentType: "sop", title, ...extra,
  });
  // Oldest first, so "newest first" alone would put the action-needed ones LAST.
  await make(me, "Needs my answer", { status: "needs-info", createdAt: new Date("2026-01-01") });
  await make(me, "Needs payment", { paymentStatus: "unpaid", createdAt: new Date("2026-01-02") });
  await make(me, "Being reviewed", { status: "in-review", createdAt: new Date("2026-01-03") });
  await make(me, "Finished", { status: "completed", createdAt: new Date("2026-01-04") });
  await make(me, "Finished, not paid", { status: "completed", paymentStatus: "unpaid", createdAt: new Date("2026-01-05") });
  await make(me, "Waiting", { createdAt: new Date("2026-01-06") });
  await make(other, "Someone else's", { status: "needs-info" });

  const list = (query = "") => request(app).get(`/api/document-requests${query}`).set("Authorization", me.auth);

  const all = await list();
  assert.equal(all.status, 200);
  assert.deepEqual(all.body.requests.map((r) => r.title),
    ["Finished, not paid", "Needs payment", "Needs my answer", "Waiting", "Finished", "Being reviewed"]);
  assert.deepEqual(all.body.summary, { action: 3, progress: 2, ready: 1, all: 6 });

  const titles = async (view) => (await list(`?view=${view}`)).body.requests.map((r) => r.title).sort();
  assert.deepEqual(await titles("action"), ["Finished, not paid", "Needs my answer", "Needs payment"]);
  assert.deepEqual(await titles("progress"), ["Being reviewed", "Waiting"]);
  assert.deepEqual(await titles("ready"), ["Finished"]);
  assert.equal((await list("?view=nonsense")).body.total, 6); // unknown filters are ignored
  assert.equal((await list("?view[$ne]=x")).body.total, 6);

  // Pages keep the same order.
  const page2 = await list("?limit=4&page=2");
  assert.deepEqual(page2.body.requests.map((r) => r.title), ["Finished", "Being reviewed"]);
  assert.equal(page2.body.total, 6);
});
