// Phase 4: the database storage warning on the admin dashboard (free Atlas plan: 512 MB in all).
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { sizeLimitMb, storageLevel } from "../src/utils/storageUsage.js";

let app;
before(async () => { app = await startTestApp(); });
after(stopTestApp);
beforeEach(clearDatabase);

const stats = async (who) => request(app).get("/api/admin/stats").set("Authorization", who.auth);

test("the admin stats include how full the database is, uploaded files counted", async () => {
  const admin = await createUser({ role: "admin" });
  // An uploaded file of 2 MB, stored the way utils/storage.js stores files (GridFS bucket "files").
  const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "files" });
  await new Promise((resolve, reject) => {
    const upload = bucket.openUploadStream("test.pdf");
    upload.on("finish", resolve).on("error", reject);
    upload.end(Buffer.alloc(2 * 1024 * 1024, 1));
  });

  const res = await stats(admin);
  assert.equal(res.status, 200);
  const { storage } = res.body.stats;
  assert.equal(storage.limitMb, 512);
  assert.equal(storage.filesMb, 2);
  assert.ok(storage.usedMb >= 2, `used ${storage.usedMb} MB should include the 2 MB file`);
  assert.ok(storage.percent > 0 && storage.percent < 80);
  assert.equal(storage.level, "ok");
});

test("students cannot see the storage numbers", async () => {
  const student = await createUser();
  assert.equal((await stats(student)).status, 403);
});

test("warning from 80%, critical from 95%, and the limit can be set (bad values fall back to 512)", () => {
  assert.equal(storageLevel(79.9), "ok");
  assert.equal(storageLevel(80), "warning");
  assert.equal(storageLevel(94.9), "warning");
  assert.equal(storageLevel(95), "critical");

  const saved = process.env.DB_SIZE_LIMIT_MB;
  try {
    process.env.DB_SIZE_LIMIT_MB = "2048";
    assert.equal(sizeLimitMb(), 2048);
    process.env.DB_SIZE_LIMIT_MB = "lots";
    assert.equal(sizeLimitMb(), 512);
    delete process.env.DB_SIZE_LIMIT_MB;
    assert.equal(sizeLimitMb(), 512);
  } finally {
    if (saved === undefined) delete process.env.DB_SIZE_LIMIT_MB;
    else process.env.DB_SIZE_LIMIT_MB = saved;
  }
});
