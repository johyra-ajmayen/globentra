// Phase 0, task 1: the S3-compatible driver (e.g. Cloudflare R2). A real S3 client signs links,
// but every request it would send goes to an in-memory stand-in bucket: no network, no real bucket.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import request from "supertest";

process.env.STORAGE_DRIVER = "s3";
process.env.S3_BUCKET = "globentra-test";
process.env.S3_ENDPOINT = "https://example-account.r2.cloudflarestorage.com";
process.env.S3_REGION = "auto";
process.env.S3_ACCESS_KEY_ID = "test-access-key";
process.env.S3_SECRET_ACCESS_KEY = "test-secret-key";

const { startTestApp, stopTestApp, clearDatabase, createUser, attachPdf, asBuffer, fakePdf } = await import("./helpers.js");
const { S3Client } = await import("@aws-sdk/client-s3");
const storage = await import("../src/utils/storage.js");

// The stand-in bucket: key -> { body, contentType, lastModified }
const bucket = new Map();
const calls = [];
const client = new S3Client({
  region: "auto", endpoint: process.env.S3_ENDPOINT, forcePathStyle: true,
  credentials: { accessKeyId: "test-access-key", secretAccessKey: "test-secret-key" },
});
client.send = async (command) => {
  const name = command.constructor.name;
  const input = command.input;
  calls.push({ name, bucket: input.Bucket, key: input.Key });
  const missing = () => Object.assign(new Error("NoSuchKey"), { name: "NoSuchKey", $metadata: { httpStatusCode: 404 } });
  switch (name) {
    case "PutObjectCommand":
      bucket.set(input.Key, { body: Buffer.from(input.Body), contentType: input.ContentType, lastModified: new Date() });
      return {};
    case "HeadObjectCommand": {
      const item = bucket.get(input.Key);
      if (!item) throw Object.assign(new Error("NotFound"), { name: "NotFound", $metadata: { httpStatusCode: 404 } });
      return { ContentLength: item.body.length, LastModified: item.lastModified, ContentType: item.contentType };
    }
    case "GetObjectCommand": {
      const item = bucket.get(input.Key);
      if (!item) throw missing();
      return { Body: Readable.from(item.body), ContentLength: item.body.length, ContentType: item.contentType };
    }
    case "DeleteObjectCommand":
      bucket.delete(input.Key);
      return {};
    case "ListObjectsV2Command":
      return {
        Contents: [...bucket.entries()].filter(([key]) => key.startsWith(input.Prefix || ""))
          .map(([Key, item]) => ({ Key, Size: item.body.length, LastModified: item.lastModified })),
        IsTruncated: false,
      };
    default:
      throw new Error(`unexpected command ${name}`);
  }
};
storage.setS3ClientForTests(client);

let app, DocumentRequest;
before(async () => {
  app = await startTestApp();
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
});
after(stopTestApp);
beforeEach(async () => { await clearDatabase(); bucket.clear(); calls.length = 0; });

const upload = (who) => attachPdf(request(app).post("/api/document-requests/upload").set("Authorization", who.auth));

test("uploads go to the bucket (nothing on the server's disk), under private/ with the owner's id", async () => {
  const a = await createUser();
  const res = await upload(a);
  assert.equal(res.status, 201);
  const key = res.body.fileUrl.slice(1);
  assert.match(key, new RegExp(`^private/${a.user._id}-`));
  assert.deepEqual(bucket.get(key).body, fakePdf);
  assert.equal(bucket.get(key).contentType, "application/pdf");
  assert.ok(calls.every((c) => c.bucket === "globentra-test"));
});

test("the download link is the bucket's own signed link: short-lived, for one file, named as a download", async () => {
  const owner = await createUser();
  const stranger = await createUser();
  const up = await upload(owner);
  const made = await request(app).post("/api/document-requests").set("Authorization", owner.auth)
    .send({ serviceType: "check", title: "My CV", userFile: { fileUrl: up.body.fileUrl, fileName: "My CV.pdf" } });
  const id = made.body.request._id;

  const res = await request(app).get(`/api/document-requests/${id}/files/draft/link`).set("Authorization", owner.auth);
  assert.equal(res.status, 200);
  const url = new URL(res.body.url);
  assert.equal(url.origin, "https://example-account.r2.cloudflarestorage.com");
  assert.equal(url.pathname, `/globentra-test/${up.body.fileUrl.slice(1)}`);
  assert.equal(url.searchParams.get("X-Amz-Expires"), "300");
  assert.ok(url.searchParams.get("X-Amz-Signature"));
  assert.match(url.searchParams.get("response-content-disposition"), /^attachment; filename="My CV\.pdf"/);
  assert.equal(url.searchParams.get("response-cache-control"), "private, no-store");
  assert.ok(!res.body.url.includes("test-secret-key"), "the secret key is never in the link");

  assert.equal((await request(app).get(`/api/document-requests/${id}/files/draft/link`).set("Authorization", stranger.auth)).status, 404);

  // On-screen viewing still works (streamed from the bucket by the server, owner only).
  const view = await asBuffer(request(app).get(`/api/document-requests/${id}/files/draft`).set("Authorization", owner.auth));
  assert.equal(view.status, 200);
  assert.deepEqual(view.body, fakePdf);
});

test("public files are served from the bucket; private ones never through the public address", async () => {
  bucket.set("uploads/123-abcdef0123456789.png", { body: Buffer.from([0x89, 0x50, 0x4e, 0x47]), contentType: "image/png", lastModified: new Date() });
  bucket.set("private/secret.pdf", { body: fakePdf, contentType: "application/pdf", lastModified: new Date() });

  const pic = await request(app).get("/uploads/123-abcdef0123456789.png");
  assert.equal(pic.status, 200);
  assert.equal(pic.headers["content-type"], "image/png");
  assert.match(pic.headers["cache-control"], /public/);

  assert.equal((await request(app).get("/uploads/secret.pdf")).status, 404);
  assert.equal((await request(app).get("/uploads/..%2Fprivate%2Fsecret.pdf")).status, 404);
  assert.equal((await request(app).get("/uploads/missing.png")).status, 404);
});

test("unused private uploads older than a day are cleaned up from the bucket; files in use stay", async () => {
  const { cleanupOrphanPrivateUploads } = await import("../src/utils/fileUsage.js");
  const a = await createUser();
  const old = new Date(Date.now() - 2 * 86400000);
  bucket.set(`private/${a.user._id}-1-aaaaaaaaaaaaaaaa.pdf`, { body: fakePdf, lastModified: old });          // abandoned
  bucket.set(`private/${a.user._id}-2-bbbbbbbbbbbbbbbb.pdf`, { body: fakePdf, lastModified: old });          // in use
  bucket.set(`private/${a.user._id}-3-cccccccccccccccc.pdf`, { body: fakePdf, lastModified: new Date() });   // too new
  await DocumentRequest.create({ user: a.user._id, serviceType: "check", title: "x", userFile: { fileUrl: `/private/${a.user._id}-2-bbbbbbbbbbbbbbbb.pdf`, fileName: "x.pdf" } });

  assert.equal(await cleanupOrphanPrivateUploads(), 1);
  assert.deepEqual([...bucket.keys()].sort(), [`private/${a.user._id}-2-bbbbbbbbbbbbbbbb.pdf`, `private/${a.user._id}-3-cccccccccccccccc.pdf`]);
});

test("deleting an account removes that person's files from the bucket", async () => {
  const a = await createUser();
  const other = await createUser();
  await upload(a);
  await upload(other);
  const res = await request(app).delete("/api/account").set("Authorization", a.auth).send({ password: a.password, confirm: "DELETE" });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const keys = [...bucket.keys()];
  assert.ok(keys.every((k) => !k.includes(String(a.user._id))));
  assert.ok(keys.some((k) => k.includes(String(other.user._id))));
});
