// Phase 4: encrypted backups. Made from a throw-away in-memory database and restored into
// another database on the same in-memory server; nothing real is touched.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";
import os from "os";
import path from "path";
import mongoose from "mongoose";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { createBackup, inspectBackup, restoreBackup } from "../src/utils/backup.js";

const PASS = "correct horse battery staple";
let dir, source, target, counter = 0;
before(async () => {
  await startTestApp();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "globentra-backup-"));
  source = mongoose.connection.db;
});
after(async () => {
  fs.rmSync(dir, { recursive: true, force: true });
  await stopTestApp();
});
beforeEach(async () => {
  await clearDatabase();
  target = mongoose.connection.client.db(`restore_${++counter}`); // a fresh, empty database
});
const file = () => path.join(dir, `b${counter}.backup`);

async function sampleData() {
  const { user } = await createUser();
  const { ObjectId, Binary } = mongoose.mongo;
  const fileId = new ObjectId();
  await source.collection("files.files").insertOne({ _id: fileId, length: 4, chunkSize: 261120, uploadDate: new Date("2026-12-01T10:00:00Z"), filename: "cv.pdf" });
  await source.collection("files.chunks").insertOne({ files_id: fileId, n: 0, data: new Binary(Buffer.from([0, 1, 2, 255])) });
  await source.collection("notes").createIndex({ title: 1 }, { unique: true, name: "title_unique" });
  await source.collection("notes").insertMany(Array.from({ length: 1201 }, (_, i) => ({ title: `Note ${i}`, n: i, at: new Date(Date.UTC(2026, 0, 1 + (i % 28))) })));
  await source.createCollection("empty");
  return { user, fileId };
}

test("a backup restores every document exactly, with types, file bytes and indexes", async () => {
  const { user, fileId } = await sampleData();
  const { counts, bytes } = await createBackup(source, file(), PASS);
  assert.equal(counts.notes, 1201);
  assert.equal(counts["files.chunks"], 1);
  assert.equal(counts.empty, 0);
  assert.ok(bytes > 0);

  // The file is encrypted: no readable text from the database in it.
  const raw = fs.readFileSync(file());
  assert.ok(!raw.includes(Buffer.from(user.email)) && !raw.includes(Buffer.from("Note 1")));

  const result = await restoreBackup(file(), PASS, target);
  assert.deepEqual(result.counts, counts);
  const restoredUser = await target.collection("users").findOne({ _id: user._id });
  assert.equal(restoredUser.email, user.email);
  assert.ok(restoredUser.password, "password hashes are kept so people can still sign in");
  assert.ok(restoredUser.createdAt instanceof Date);
  const chunk = await target.collection("files.chunks").findOne({ files_id: fileId });
  assert.deepEqual([...chunk.data.buffer], [0, 1, 2, 255]);
  assert.equal(await target.collection("notes").countDocuments(), 1201);
  const unique = (await target.collection("notes").indexes()).find((i) => i.name === "title_unique");
  assert.ok(unique?.unique, "indexes come back too");
  assert.ok((await target.listCollections({ name: "empty" }).toArray()).length === 1);
});

test("a wrong passphrase or a damaged file is refused before anything is written", async () => {
  await sampleData();
  await createBackup(source, file(), PASS);
  await assert.rejects(inspectBackup(file(), "this is not the passphrase"), /wrong passphrase, or the file is damaged/);

  const damaged = fs.readFileSync(file());
  damaged[damaged.length - 40] ^= 0xff; // flip one byte
  fs.writeFileSync(file(), damaged);
  await assert.rejects(restoreBackup(file(), PASS, target), /wrong passphrase, or the file is damaged/);
  assert.equal((await target.listCollections().toArray()).length, 0);

  fs.writeFileSync(file(), "hello");
  await assert.rejects(inspectBackup(file(), PASS), /not a GLOBENTRA backup/);
});

test("never restores over existing data, and needs a long passphrase", async () => {
  await sampleData();
  await createBackup(source, file(), PASS);
  await target.collection("notes").insertOne({ title: "live data" });
  await assert.rejects(restoreBackup(file(), PASS, target), /already has data in "notes"/);
  assert.equal(await target.collection("notes").countDocuments(), 1);
  await assert.rejects(createBackup(source, path.join(dir, "short.backup"), "short"), /at least 16 characters/);
});

test("checking a backup needs no database and reports what is in it", async () => {
  await sampleData();
  await createBackup(source, file(), PASS);
  const { meta, counts } = await inspectBackup(file(), PASS);
  assert.equal(meta.version, 1);
  assert.equal(meta.database, source.databaseName);
  assert.equal(counts.notes, 1201);
});
