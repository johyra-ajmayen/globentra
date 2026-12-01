// Files are deleted only when nothing anywhere still uses them, and abandoned
// private uploads are cleaned up.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import path from "path";
import request from "supertest";
import {
  startTestApp, stopTestApp, clearDatabase, createUser, fakePdf, storedFileExists, writePublicUpload,
} from "./helpers.js";

let app, Opportunity, Homepage, DocumentTemplate, DocumentRequest, cleanupOrphanPrivateUploads, countFileUsage;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: Homepage } = await import("../src/models/homepage.js"));
  ({ default: DocumentTemplate } = await import("../src/models/documentTemplate.js"));
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
  ({ cleanupOrphanPrivateUploads, countFileUsage } = await import("../src/utils/fileUsage.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const opportunity = (image) => ({
  title: "Test Scholarship", type: "scholarship", country: "UK",
  description: "A long enough test description.", officialLink: "https://example.com", image,
});

test("countFileUsage counts references in every collection", async () => {
  const shared = writePublicUpload("shared.jpg");
  const user = await createUser();
  await Opportunity.create(opportunity(shared));
  await Homepage.create({ heroImage: shared });
  await DocumentTemplate.create({ title: "T", slug: "t", fileUrl: shared, fileName: "t.pdf" });
  await DocumentRequest.create({ user: user.user._id, serviceType: "check", title: "R", userFile: { fileUrl: shared } });
  assert.equal(await countFileUsage(shared), 4);
  assert.equal(await countFileUsage("/uploads/nobody-uses-this.jpg"), 0);
});

test("replacing an opportunity image keeps it if the homepage still uses it", async () => {
  const admin = await createUser({ role: "admin" });
  const shared = writePublicUpload("shared.jpg");
  const opp = await Opportunity.create(opportunity(shared));
  await Homepage.create({ heroImage: shared });

  const res = await request(app).put(`/api/admin/opportunities/${opp._id}`).set("Authorization", admin.auth).send({ image: "" });
  assert.equal(res.status, 200);
  assert.equal(storedFileExists(shared), true);
});

test("replacing an image nobody else uses deletes the old file", async () => {
  const admin = await createUser({ role: "admin" });
  const oldImage = writePublicUpload("old.jpg");
  const newImage = writePublicUpload("new.jpg");
  const opp = await Opportunity.create(opportunity(oldImage));

  const res = await request(app).put(`/api/admin/opportunities/${opp._id}`).set("Authorization", admin.auth).send({ image: newImage });
  assert.equal(res.status, 200);
  assert.equal(storedFileExists(oldImage), false);
  assert.equal(storedFileExists(newImage), true);
});

test("deleting an opportunity removes its image unless something else uses it", async () => {
  const admin = await createUser({ role: "admin" });
  const solo = writePublicUpload("solo.jpg");
  const shared = writePublicUpload("shared.jpg");
  const soloOpp = await Opportunity.create(opportunity(solo));
  const sharedOpp = await Opportunity.create(opportunity(shared));
  await Homepage.create({ heroImage: shared });

  await request(app).delete(`/api/admin/opportunities/${soloOpp._id}`).set("Authorization", admin.auth).expect(200);
  await request(app).delete(`/api/admin/opportunities/${sharedOpp._id}`).set("Authorization", admin.auth).expect(200);
  assert.equal(storedFileExists(solo), false);
  assert.equal(storedFileExists(shared), true);
});

test("static images in /images are never touched", async () => {
  const admin = await createUser({ role: "admin" });
  const opp = await Opportunity.create(opportunity("/images/hero-campus.svg"));
  const res = await request(app).delete(`/api/admin/opportunities/${opp._id}`).set("Authorization", admin.auth);
  assert.equal(res.status, 200);
});

test("deleting a template keeps a file another template still uses", async () => {
  const admin = await createUser({ role: "admin" });
  const shared = writePublicUpload("shared.pdf");
  const first = await DocumentTemplate.create({ title: "A", slug: "a", fileUrl: shared, fileName: "a.pdf" });
  await DocumentTemplate.create({ title: "B", slug: "b", fileUrl: shared, fileName: "b.pdf" });

  await request(app).delete(`/api/admin/documents/${first._id}`).set("Authorization", admin.auth).expect(200);
  assert.equal(storedFileExists(shared), true);
});

test("cleanup removes old unused private uploads and keeps used or recent ones", async () => {
  const user = await createUser();
  const privateDir = process.env.PRIVATE_UPLOADS_DIR;
  const twoDaysAgo = Date.now() / 1000 - 2 * 24 * 60 * 60;
  const write = (name, old) => {
    const full = path.join(privateDir, name);
    fs.writeFileSync(full, fakePdf);
    if (old) fs.utimesSync(full, twoDaysAgo, twoDaysAgo);
    return `/private/${name}`;
  };

  const abandoned = write(`${user.user._id}-1-aaaaaaaaaaaaaaaa.pdf`, true);
  const used = write(`${user.user._id}-2-bbbbbbbbbbbbbbbb.pdf`, true);
  const recent = write(`${user.user._id}-3-cccccccccccccccc.pdf`, false);
  await DocumentRequest.create({ user: user.user._id, serviceType: "check", title: "R", userFile: { fileUrl: used } });

  const removed = await cleanupOrphanPrivateUploads();
  assert.equal(removed, 1);
  assert.equal(storedFileExists(abandoned), false);
  assert.equal(storedFileExists(used), true);
  assert.equal(storedFileExists(recent), true);
});
