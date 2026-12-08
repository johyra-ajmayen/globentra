// Uploaded files kept inside MongoDB (GridFS), so they survive redeploys on Render's free plan.
// Uses the in-memory test database, never a real one.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.STORAGE_DRIVER = "mongodb";

const { startTestApp, stopTestApp, clearDatabase, createUser, attachPdf, asBuffer, fakePdf } = await import("./helpers.js");
const storage = await import("../src/utils/storage.js");
const { default: mongoose } = await import("mongoose");

let app, DocumentRequest;
before(async () => {
  app = await startTestApp();
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  // GridFS keeps files in two collections of its own; empty them too.
  for (const name of ["files.files", "files.chunks"]) await mongoose.connection.db.collection(name).deleteMany({});
});

const upload = (who) => attachPdf(request(app).post("/api/document-requests/upload").set("Authorization", who.auth));
const storedKeys = async () => (await mongoose.connection.db.collection("files.files").find().toArray()).map((f) => f.filename).sort();

test("put, stat, read, list and delete work against the database", async () => {
  await storage.putFile("uploads/1-aaaaaaaaaaaaaaaa.png", Buffer.from([1, 2, 3]), "image/png");
  const info = await storage.statFile("uploads/1-aaaaaaaaaaaaaaaa.png");
  assert.equal(info.size, 3);
  assert.equal(info.contentType, "image/png");
  assert.ok(info.lastModified instanceof Date);
  assert.equal(await storage.statFile("uploads/missing.png"), null);
  assert.equal(await storage.readFileStream("uploads/missing.png"), null);

  // Never overwrites an existing file.
  await assert.rejects(storage.putFile("uploads/1-aaaaaaaaaaaaaaaa.png", Buffer.from([9]), "image/png"), { code: "EEXIST" });
  // Only our two areas are allowed.
  await assert.rejects(storage.putFile("elsewhere/x.png", Buffer.from([9]), "image/png"), /Invalid storage key/);

  await storage.putFile("private/u1-1-bbbbbbbbbbbbbbbb.pdf", fakePdf, "application/pdf");
  // A "." in the prefix is matched literally, not as "any character".
  assert.deepEqual((await storage.listFiles("private/u1-")).map((f) => f.key), ["private/u1-1-bbbbbbbbbbbbbbbb.pdf"]);
  assert.deepEqual(await storage.listFiles("private/u1."), []);

  await storage.deleteFile("uploads/1-aaaaaaaaaaaaaaaa.png");
  await storage.deleteFile("uploads/1-aaaaaaaaaaaaaaaa.png"); // already gone: not an error
  assert.deepEqual(await storedKeys(), ["private/u1-1-bbbbbbbbbbbbbbbb.pdf"]);
  assert.equal(await mongoose.connection.db.collection("files.chunks").countDocuments(), 1); // the deleted file's bytes are gone too
});

test("uploads are saved in the database under private/ with the owner's id", async () => {
  const a = await createUser();
  const res = await upload(a);
  assert.equal(res.status, 201);
  const key = res.body.fileUrl.slice(1);
  assert.match(key, new RegExp(`^private/${a.user._id}-`));
  assert.deepEqual(await storedKeys(), [key]);
  assert.equal((await storage.statFile(key)).contentType, "application/pdf");
});

test("private files: owner-only signed links and on-screen viewing are read from the database", async () => {
  const owner = await createUser();
  const stranger = await createUser();
  const up = await upload(owner);
  const made = await request(app).post("/api/document-requests").set("Authorization", owner.auth)
    .send({ serviceType: "check", title: "My CV", userFile: { fileUrl: up.body.fileUrl, fileName: "My CV.pdf" } });
  const id = made.body.request._id;

  const link = await request(app).get(`/api/document-requests/${id}/files/draft/link`).set("Authorization", owner.auth);
  assert.equal(link.status, 200);
  assert.match(link.body.url, /^\/files\/signed\//); // signed by this server, like local storage
  const download = await asBuffer(request(app).get(`/api${link.body.url}`)); // the frontend puts it after the API address
  assert.equal(download.status, 200);
  assert.deepEqual(download.body, fakePdf);
  assert.match(download.headers["content-disposition"], /^attachment; filename="My CV\.pdf"/);

  assert.equal((await request(app).get(`/api/document-requests/${id}/files/draft/link`).set("Authorization", stranger.auth)).status, 404);

  const view = await asBuffer(request(app).get(`/api/document-requests/${id}/files/draft`).set("Authorization", owner.auth));
  assert.equal(view.status, 200);
  assert.deepEqual(view.body, fakePdf);
});

test("public files are served from the database; private ones never through the public address", async () => {
  await storage.putFile("uploads/123-abcdef0123456789.png", Buffer.from([0x89, 0x50, 0x4e, 0x47]), "image/png");
  await storage.putFile("private/secret.pdf", fakePdf, "application/pdf");

  const pic = await request(app).get("/uploads/123-abcdef0123456789.png");
  assert.equal(pic.status, 200);
  assert.equal(pic.headers["content-type"], "image/png");
  assert.match(pic.headers["cache-control"], /public/);

  assert.equal((await request(app).get("/uploads/secret.pdf")).status, 404);
  assert.equal((await request(app).get("/uploads/..%2Fprivate%2Fsecret.pdf")).status, 404);
  assert.equal((await request(app).get("/uploads/missing.png")).status, 404);
});

test("unused private uploads older than a day are cleaned up; files in use stay", async () => {
  const { cleanupOrphanPrivateUploads } = await import("../src/utils/fileUsage.js");
  const a = await createUser();
  const keys = [1, 2, 3].map((n) => `private/${a.user._id}-${n}-${String(n).repeat(16)}.pdf`);
  for (const key of keys) await storage.putFile(key, fakePdf, "application/pdf");
  // Make the first two look two days old.
  const old = new Date(Date.now() - 2 * 86400000);
  await mongoose.connection.db.collection("files.files").updateMany({ filename: { $in: keys.slice(0, 2) } }, { $set: { uploadDate: old } });
  await DocumentRequest.create({ user: a.user._id, serviceType: "check", title: "x", userFile: { fileUrl: `/${keys[1]}`, fileName: "x.pdf" } });

  assert.equal(await cleanupOrphanPrivateUploads(), 1);
  assert.deepEqual(await storedKeys(), [keys[1], keys[2]]);
});

test("deleting an account removes that person's files from the database", async () => {
  const a = await createUser();
  const other = await createUser();
  await upload(a);
  await upload(other);
  const res = await request(app).delete("/api/account").set("Authorization", a.auth).send({ password: a.password, confirm: "DELETE" });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const keys = await storedKeys();
  assert.ok(keys.every((k) => !k.includes(String(a.user._id))));
  assert.ok(keys.some((k) => k.includes(String(other.user._id))));
});
