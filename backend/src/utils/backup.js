// Encrypted database backups (Phase 4): every collection, including uploaded files (GridFS),
// in one file that only the passphrase can open. Used by the weekly GitHub Actions backup
// (.github/workflows/backup.yml) and by `npm run backup` / `npm run backup:restore`.
//
// File format (version 1):
//   "GLBK1" | salt (16 bytes) | iv (12 bytes) | AES-256-GCM( gzip( JSON lines ) ) | tag (16 bytes)
// The key comes from the passphrase with scrypt. GCM also detects any change to the file.
// JSON lines, in order:
//   { type: "meta", version, createdAt, database }
//   { type: "collection", name, indexes }     once per collection, before its documents
//   { type: "doc", c: <collection>, d: <document as Extended JSON> }
//   { type: "end", counts: { <collection>: n } }  proves the backup is complete
// Extended JSON keeps MongoDB types exactly (ObjectId, Date, binary file chunks, ...).
import crypto from "crypto";
import fs from "fs";
import readline from "readline";
import zlib from "zlib";
import { pipeline } from "stream/promises";
import { Readable } from "stream";
import mongoose from "mongoose";

const { EJSON } = mongoose.mongo.BSON;
const MAGIC = Buffer.from("GLBK1");
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const HEADER_BYTES = MAGIC.length + SALT_BYTES + IV_BYTES;
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
export const MIN_PASSPHRASE = 16;
const BATCH = 500;

function keyFrom(passphrase, salt) {
  if (typeof passphrase !== "string" || passphrase.length < MIN_PASSPHRASE) {
    throw new Error(`The backup passphrase must be at least ${MIN_PASSPHRASE} characters`);
  }
  return crypto.scryptSync(passphrase, salt, 32, SCRYPT);
}

// The collections to back up: everything except MongoDB's own system collections.
async function collectionNames(db) {
  const list = await db.listCollections({}, { nameOnly: true }).toArray();
  return list.map((c) => c.name).filter((name) => !name.startsWith("system.")).sort();
}

// Writes an encrypted backup of `db` (a MongoDB driver Db) to `outPath`.
// Returns { counts, bytes }.
export async function createBackup(db, outPath, passphrase) {
  const salt = crypto.randomBytes(SALT_BYTES);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv("aes-256-gcm", keyFrom(passphrase, salt), iv);
  const counts = {};

  async function* lines() {
    yield JSON.stringify({ type: "meta", version: 1, createdAt: new Date().toISOString(), database: db.databaseName }) + "\n";
    for (const name of await collectionNames(db)) {
      const collection = db.collection(name);
      const indexes = (await collection.indexes()).filter((index) => index.name !== "_id_");
      yield JSON.stringify({ type: "collection", name, indexes }) + "\n";
      counts[name] = 0;
      for await (const doc of collection.find({}, { sort: { _id: 1 } })) {
        yield JSON.stringify({ type: "doc", c: name, d: EJSON.serialize(doc, { relaxed: false }) }) + "\n";
        counts[name]++;
      }
    }
    yield JSON.stringify({ type: "end", counts }) + "\n";
  }

  const out = fs.createWriteStream(outPath, { mode: 0o600 });
  out.write(Buffer.concat([MAGIC, salt, iv]));
  await pipeline(Readable.from(lines()), zlib.createGzip({ level: 9 }), cipher, out, { end: false });
  await new Promise((resolve, reject) => out.end(cipher.getAuthTag(), (err) => (err ? reject(err) : resolve())));
  return { counts, bytes: fs.statSync(outPath).size };
}

// Opens a backup file: checks the passphrase and that nothing was changed, and returns
// the readable JSON lines. (The whole file is read into memory: backups here are small.)
function openBackup(filePath, passphrase) {
  const file = fs.readFileSync(filePath);
  if (file.length < HEADER_BYTES + TAG_BYTES || !file.subarray(0, MAGIC.length).equals(MAGIC)) {
    throw new Error("This is not a GLOBENTRA backup file");
  }
  const salt = file.subarray(MAGIC.length, MAGIC.length + SALT_BYTES);
  const iv = file.subarray(MAGIC.length + SALT_BYTES, HEADER_BYTES);
  const tag = file.subarray(file.length - TAG_BYTES);
  const decipher = crypto.createDecipheriv("aes-256-gcm", keyFrom(passphrase, salt), iv);
  decipher.setAuthTag(tag);
  let gzipped;
  try {
    gzipped = Buffer.concat([decipher.update(file.subarray(HEADER_BYTES, file.length - TAG_BYTES)), decipher.final()]);
  } catch {
    throw new Error("Could not open the backup: wrong passphrase, or the file is damaged");
  }
  return readline.createInterface({ input: Readable.from([zlib.gunzipSync(gzipped)]), crlfDelay: Infinity });
}

// Reads a backup without touching any database, and checks it is complete.
// Returns { meta, counts }.
export async function inspectBackup(filePath, passphrase) {
  let meta = null, end = null;
  const seen = {};
  for await (const line of openBackup(filePath, passphrase)) {
    if (!line) continue;
    const entry = JSON.parse(line);
    if (entry.type === "meta") meta = entry;
    else if (entry.type === "collection") seen[entry.name] = 0;
    else if (entry.type === "doc") seen[entry.c] = (seen[entry.c] || 0) + 1;
    else if (entry.type === "end") end = entry;
  }
  if (!meta || !end) throw new Error("The backup is incomplete (it was cut off while being written)");
  for (const [name, n] of Object.entries(end.counts)) {
    if (seen[name] !== n) throw new Error(`The backup is incomplete: ${name} has ${seen[name] ?? 0} of ${n} documents`);
  }
  return { meta, counts: end.counts };
}

// Restores a backup into `db`. Refuses if any of its collections already holds documents,
// so it can never mix with (or overwrite) live data. Returns { meta, counts }.
export async function restoreBackup(filePath, passphrase, db) {
  const { meta, counts } = await inspectBackup(filePath, passphrase); // fails before any write
  for (const name of Object.keys(counts)) {
    if (await db.collection(name).estimatedDocumentCount() > 0) {
      throw new Error(`Refusing to restore: the target database already has data in "${name}". Restore into an empty database.`);
    }
  }

  const restored = {};
  const indexes = {};
  let batch = [], batchCollection = null;
  const flush = async () => {
    if (batch.length) await db.collection(batchCollection).insertMany(batch, { ordered: true });
    restored[batchCollection] = (restored[batchCollection] || 0) + batch.length;
    batch = [];
  };
  for await (const line of openBackup(filePath, passphrase)) {
    if (!line) continue;
    const entry = JSON.parse(line);
    if (entry.type === "collection") {
      if (batchCollection) await flush();
      batchCollection = entry.name;
      indexes[entry.name] = entry.indexes;
      restored[entry.name] = 0;
      await db.createCollection(entry.name).catch(() => {}); // keeps empty collections too
    } else if (entry.type === "doc") {
      batch.push(EJSON.deserialize(entry.d, { relaxed: false }));
      if (batch.length >= BATCH) await flush();
    }
  }
  if (batchCollection) await flush();

  for (const [name, list] of Object.entries(indexes)) {
    for (const { key, v: _v, ns: _ns, ...options } of list) {
      await db.collection(name).createIndex(key, options);
    }
  }
  for (const [name, n] of Object.entries(counts)) {
    if (restored[name] !== n) throw new Error(`Restore check failed: ${name} has ${restored[name]} of ${n} documents`);
  }
  return { meta, counts };
}
