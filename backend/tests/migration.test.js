// One-time migration of pre-Module-1 public drafts into private storage.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  startTestApp, stopTestApp, clearDatabase, createUser, asBuffer, storedFileExists, writePublicUpload,
} from "./helpers.js";

let app, DocumentRequest, DocumentTemplate, PRIVATE_FILE_PATTERN, planMigration, applyMigration, rollbackMigration;
before(async () => {
  app = await startTestApp();
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
  ({ default: DocumentTemplate } = await import("../src/models/documentTemplate.js"));
  ({ PRIVATE_FILE_PATTERN } = await import("../src/middleware/uploadMiddleware.js"));
  ({ planMigration, applyMigration, rollbackMigration } = await import("../src/utils/migratePrivateDrafts.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

let fileCounter = 0;
// An "old" request whose files are still in the PUBLIC folder (as before Module 1).
async function oldRequest(owner, { draft = true, corrected = false, reviewer = null, status = "pending" } = {}) {
  fileCounter += 1;
  return DocumentRequest.create({
    user: owner.user._id,
    serviceType: "check",
    title: `Old request ${fileCounter}`,
    status,
    reviewedBy: reviewer?.user._id || null,
    userFile: draft ? { fileUrl: writePublicUpload(`old-draft-${fileCounter}.pdf`, `draft ${fileCounter}`), fileName: "cv.pdf" } : null,
    correctedFile: corrected ? { fileUrl: writePublicUpload(`old-fixed-${fileCounter}.docx`, `fixed ${fileCounter}`), fileName: "fixed.docx" } : null,
  });
}

test("the dry-run plan finds only public request files, and flags missing ones without changing anything", async () => {
  const a = await createUser();
  const withFile = await oldRequest(a);
  const missing = await DocumentRequest.create({ user: a.user._id, serviceType: "check", title: "Missing", userFile: { fileUrl: "/uploads/gone.pdf", fileName: "gone.pdf" } });
  await DocumentRequest.create({ user: a.user._id, serviceType: "make", title: "Already private", userFile: { fileUrl: `/private/${a.user._id}-1-aaaaaaaaaaaaaaaa.pdf` } });

  const plan = await planMigration();
  assert.equal(plan.length, 2);
  assert.equal(plan.find((i) => i.requestId === String(withFile._id)).problem, "");
  assert.equal(plan.find((i) => i.requestId === String(missing._id)).problem, "file not found on disk");
  // Planning changed nothing.
  assert.equal((await DocumentRequest.findById(withFile._id)).userFile.fileUrl.startsWith("/uploads/"), true);
});

test("applying moves drafts and returned files to private storage with owner-stamped names", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  const req = await oldRequest(a, { corrected: true, reviewer: admin });
  const oldDraft = req.userFile.fileUrl;
  const oldFixed = req.correctedFile.fileUrl;

  const log = await applyMigration(await planMigration());
  assert.equal(log.filter((e) => e.status === "migrated").length, 2);

  const after = await DocumentRequest.findById(req._id);
  assert.match(after.userFile.fileUrl, PRIVATE_FILE_PATTERN);
  assert.ok(after.userFile.fileUrl.startsWith(`/private/${a.user._id}-`));          // the applicant owns the draft
  assert.ok(after.correctedFile.fileUrl.startsWith(`/private/${admin.user._id}-`)); // the reviewer owns the returned file
  assert.equal(after.userFile.fileName, "cv.pdf");                                  // display name unchanged
  assert.equal(storedFileExists(after.userFile.fileUrl), true);
  assert.equal(storedFileExists(oldDraft), false);   // public copies removed...
  assert.equal(storedFileExists(oldFixed), false);
  assert.equal((await request(app).get(oldDraft)).status, 404); // ...and no longer downloadable by link
});

test("after migrating, the owner can still download and the Module 1 rules apply", async () => {
  const a = await createUser();
  const b = await createUser();
  const req = await oldRequest(a);
  await applyMigration(await planMigration());

  const download = (who) => asBuffer(request(app).get(`/api/document-requests/${req._id}/files/draft`).set("Authorization", who.auth));
  const own = await download(a);
  assert.equal(own.status, 200);
  assert.equal(own.body.toString(), `draft ${fileCounter}`);
  assert.equal((await download(b)).status, 404);

  // Cancelling now deletes the migrated private draft (it carries the owner's id).
  const migrated = (await DocumentRequest.findById(req._id)).userFile.fileUrl;
  await request(app).delete(`/api/document-requests/${req._id}`).set("Authorization", a.auth).expect(200);
  assert.equal(storedFileExists(migrated), false);
});

test("a public file still used elsewhere (e.g. a template) is copied but never deleted", async () => {
  const a = await createUser();
  const shared = writePublicUpload("template.pdf", "template");
  await DocumentTemplate.create({ title: "CV", slug: "cv", fileUrl: shared, fileName: "template.pdf" });
  // A record made by the pre-Module-1 bug, pointing at the public template.
  const req = await DocumentRequest.create({ user: a.user._id, serviceType: "check", title: "Exploit", userFile: { fileUrl: shared, fileName: "x.pdf" } });

  const log = await applyMigration(await planMigration());
  assert.equal(log[0].publicDeleted, false);
  assert.equal(storedFileExists(shared), true); // the template keeps working
  assert.ok((await DocumentRequest.findById(req._id)).userFile.fileUrl.startsWith("/private/"));
});

test("a record changed during the migration is left alone and its copy removed", async () => {
  const a = await createUser();
  const req = await oldRequest(a);
  const plan = await planMigration();
  // Someone replaces the draft between planning and applying.
  await DocumentRequest.updateOne({ _id: req._id }, { $set: { "userFile.fileUrl": "/private/replaced.pdf" } });

  const log = await applyMigration(plan);
  assert.match(log[0].status, /record changed/);
  assert.equal((await DocumentRequest.findById(req._id)).userFile.fileUrl, "/private/replaced.pdf");
});

test("rollback restores the original public files and records", async () => {
  const a = await createUser();
  const req = await oldRequest(a);
  const oldDraft = req.userFile.fileUrl;
  const log = await applyMigration(await planMigration());
  const privateUrl = log[0].newUrl;

  const restored = await rollbackMigration(log);
  assert.equal(restored, 1);
  assert.equal((await DocumentRequest.findById(req._id)).userFile.fileUrl, oldDraft);
  assert.equal(storedFileExists(oldDraft), true);
  assert.equal(storedFileExists(privateUrl), false);
});

test("running it twice is harmless: nothing is left to migrate", async () => {
  const a = await createUser();
  await oldRequest(a);
  await applyMigration(await planMigration());
  assert.deepEqual(await planMigration(), []);
});
