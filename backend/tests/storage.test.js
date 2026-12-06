// Phase 0, task 1: file signatures, short-lived signed download links, and who may get them
// (local storage driver; the S3 driver has its own file, storageS3.test.js).
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser, attachPdf, asBuffer, fakePdf } from "./helpers.js";
import { contentMatchesExtension, detectFileType } from "../src/utils/fileSignature.js";

let app, DocumentRequest, storage;
before(async () => {
  app = await startTestApp();
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
  storage = await import("../src/utils/storage.js");
});
after(stopTestApp);
beforeEach(clearDatabase);

// Tiny but real file headers.
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.from([0, 0, 0, 0]), Buffer.from("WEBPVP8 ")]);
const DOC = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]);
const zip = (...names) => Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.from(names.join("\0"))]);
const DOCX = zip("[Content_Types].xml", "word/document.xml");

test("file types are recognised by their content, not their name", () => {
  assert.equal(detectFileType(fakePdf), "pdf");
  assert.equal(detectFileType(PNG), "png");
  assert.equal(detectFileType(JPG), "jpg");
  assert.equal(detectFileType(WEBP), "webp");
  assert.equal(detectFileType(DOC), "doc");
  assert.equal(detectFileType(DOCX), "docx");
  assert.equal(detectFileType(zip("[Content_Types].xml", "xl/workbook.xml")), null); // Excel, not Word
  assert.equal(detectFileType(zip("evil.exe")), null);                                  // a plain ZIP
  assert.equal(detectFileType(Buffer.from("MZ fake program")), null);
  assert.equal(detectFileType(Buffer.from("<html>")), null);

  assert.equal(contentMatchesExtension(fakePdf, ".pdf"), true);
  assert.equal(contentMatchesExtension(JPG, ".jpeg"), true);
  assert.equal(contentMatchesExtension(PNG, ".pdf"), false);  // a picture renamed to .pdf
  assert.equal(contentMatchesExtension(fakePdf, ".docx"), false);
  assert.equal(contentMatchesExtension(fakePdf, ".exe"), false);
});

test("an upload whose content doesn't match its type is refused (and nothing is stored)", async () => {
  const a = await createUser();
  const disguised = await request(app).post("/api/document-requests/upload").set("Authorization", a.auth)
    .attach("file", PNG, { filename: "transcript.pdf", contentType: "application/pdf" });
  assert.equal(disguised.status, 400);
  assert.match(disguised.body.message, /content doesn't match/);
  assert.equal((await storage.listFiles(`private/${a.user._id}-`)).length, 0);

  const script = await request(app).post("/api/document-requests/upload").set("Authorization", a.auth)
    .attach("file", Buffer.from("<script>alert(1)</script>"), { filename: "cv.docx", contentType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  assert.equal(script.status, 400);

  const real = await attachPdf(request(app).post("/api/document-requests/upload").set("Authorization", a.auth));
  assert.equal(real.status, 201);
  assert.match(real.body.fileUrl, new RegExp(`^/private/${a.user._id}-\\d+-[a-f0-9]{16}\\.pdf$`));
  assert.equal(real.body.fileType, "application/pdf");
});

test("admin image uploads are checked the same way", async () => {
  const admin = await createUser({ role: "admin" });
  const fake = await request(app).post("/api/admin/uploads").set("Authorization", admin.auth)
    .attach("image", fakePdf, { filename: "photo.png", contentType: "image/png" });
  assert.equal(fake.status, 400);
  const real = await request(app).post("/api/admin/uploads").set("Authorization", admin.auth)
    .attach("image", PNG, { filename: "photo.png", contentType: "image/png" });
  assert.equal(real.status, 201);
  assert.match(real.body.image, /^\/uploads\/\d+-[a-f0-9]{16}\.png$/);
  const served = await request(app).get(real.body.image);
  assert.equal(served.status, 200);
});

// A request with an uploaded draft, owned by `who`.
async function requestWithDraft(who, extra = {}) {
  const up = await attachPdf(request(app).post("/api/document-requests/upload").set("Authorization", who.auth));
  const res = await request(app).post("/api/document-requests").set("Authorization", who.auth)
    .send({ serviceType: "check", title: "My CV", userFile: { fileUrl: up.body.fileUrl, fileName: "My CV (final).pdf" }, ...extra });
  assert.equal(res.status, 201);
  return res.body.request._id;
}
const linkFor = (who, id, kind = "draft") =>
  request(app).get(`/api/document-requests/${id}/files/${kind}/link`).set("Authorization", who.auth);

test("the owner and admins get a short-lived signed link that downloads the file", async () => {
  const owner = await createUser();
  const admin = await createUser({ role: "admin" });
  const id = await requestWithDraft(owner);

  const res = await linkFor(owner, id);
  assert.equal(res.status, 200);
  assert.match(res.body.url, /^\/files\/signed\/[\w-]+\.[\w-]+$/);
  const minutes = (new Date(res.body.expiresAt) - Date.now()) / 60000;
  assert.ok(minutes > 4 && minutes <= 5, `expires in about 5 minutes (${minutes})`);
  assert.equal(res.headers["cache-control"], "private, no-store");

  // The link alone downloads the file (no login needed: the link is the permission).
  const file = await asBuffer(request(app).get(`/api${res.body.url}`));
  assert.equal(file.status, 200);
  assert.deepEqual(file.body, fakePdf);
  assert.equal(file.headers["content-type"], "application/pdf");
  assert.match(file.headers["content-disposition"], /^attachment; filename="My CV \(final\)\.pdf"/);
  assert.equal(file.headers["cache-control"], "private, no-store");

  assert.equal((await linkFor(admin, id)).status, 200);
});

test("other students get no link; changed or expired links don't work", async () => {
  const owner = await createUser();
  const stranger = await createUser();
  const id = await requestWithDraft(owner);

  assert.equal((await linkFor(stranger, id)).status, 404);
  assert.equal((await request(app).get(`/api/document-requests/${id}/files/draft/link`)).status, 401);
  assert.equal((await linkFor(owner, id, "secret")).status, 404);

  const { url } = (await linkFor(owner, id)).body;
  const [token, signature] = url.replace("/files/signed/", "").split(".");
  // Pointing the link at another file breaks the signature.
  const otherPayload = Buffer.from(JSON.stringify({ k: "private/someone-else.pdf", e: Date.now() + 60000, n: "x.pdf", t: "" })).toString("base64url");
  assert.equal((await request(app).get(`/api/files/signed/${otherPayload}.${signature}`)).status, 403);
  assert.equal((await request(app).get(`/api/files/signed/${token}.${signature.slice(0, -2)}xx`)).status, 403);
  assert.equal((await request(app).get("/api/files/signed/nonsense")).status, 403);

  // An expired link (made with a negative lifetime) is refused.
  const doc = await DocumentRequest.findById(id);
  const expired = await storage.signedDownloadLink(storage.keyForStoredPath(doc.userFile.fileUrl), { fileName: "x.pdf", seconds: -1 });
  const refused = await request(app).get(`/api${expired.url}`);
  assert.equal(refused.status, 403);
  assert.match(refused.body.message, /expired/);
});

test("a finished paid document gets no link until it is paid", async () => {
  const owner = await createUser();
  const id = await requestWithDraft(owner);
  await DocumentRequest.updateOne({ _id: id }, {
    paymentStatus: "unpaid",
    correctedFile: { fileUrl: (await DocumentRequest.findById(id)).userFile.fileUrl, fileName: "done.pdf" },
  });
  assert.equal((await linkFor(owner, id, "corrected")).status, 402);
});

test("public template files and private files stay separate", async () => {
  const owner = await createUser();
  const id = await requestWithDraft(owner);
  const doc = await DocumentRequest.findById(id);
  const name = doc.userFile.fileUrl.split("/").pop();
  // The private file is not reachable through the public address.
  assert.equal((await request(app).get(`/uploads/${name}`)).status, 404);
});
