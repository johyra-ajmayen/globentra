import fs from "fs";
import path from "path";
import crypto from "crypto";
import { pipeline } from "stream/promises";
import {
  S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand, DeleteObjectCommand, ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import mongoose from "mongoose";
import { escapeRegex } from "./escapeRegex.js";

// ============================================================================
// Where uploaded files live (Phase 0, task 1).
//
// STORAGE_DRIVER chooses the place:
//   - "local" (default, for development): two folders on this computer, as before.
//       UPLOADS_DIR          public files (images, templates)      default backend/uploads
//       PRIVATE_UPLOADS_DIR  applicants' private files              default backend/private-uploads
//   - "s3": an S3-compatible object store, e.g. Cloudflare R2. Files survive redeploys.
//       S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_ENDPOINT (R2:
//       https://<account-id>.r2.cloudflarestorage.com), S3_REGION (R2: "auto").
//       The bucket stays PRIVATE: nobody can read it directly.
//   - "mongodb": inside the app's own MongoDB database (GridFS: the "files.files" and
//       "files.chunks" collections). Files survive redeploys and no extra account is needed.
//       Mind the database's size limit (MongoDB Atlas free tier: 512 MB in all).
//       Like "local", private files are handed out through links this server signs itself.
//
// Files are addressed by a KEY: "uploads/<name>" (public) or "private/<name>" (private).
// The database keeps the same paths as always ("/uploads/<name>", "/private/<name>"), so
// switching driver needs no change to any record.
//
// Private files are only ever handed out through SHORT-LIVED SIGNED LINKS, created after the
// owner/admin check. With S3 the bucket signs them; locally this server signs them itself.
// ============================================================================

export const storageDriver = () => (process.env.STORAGE_DRIVER || "local").toLowerCase();
export const usesObjectStorage = () => storageDriver() === "s3";
export const usesDatabaseStorage = () => storageDriver() === "mongodb";
// True when files are not in a folder on this server, so it must read and pass them on itself.
export const usesRemoteStorage = () => usesObjectStorage() || usesDatabaseStorage();
export const SIGNED_LINK_SECONDS = 5 * 60;

// ---------- the two local folders ----------
export const uploadsDir = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : path.join(process.cwd(), "uploads");
export const privateUploadsDir = process.env.PRIVATE_UPLOADS_DIR
  ? path.resolve(process.env.PRIVATE_UPLOADS_DIR)
  : path.join(process.cwd(), "private-uploads");

// Safety check: if the private folder were inside the public one, every private file
// would be downloadable by anyone. Stop the server instead.
const relativeToPublic = path.relative(uploadsDir, privateUploadsDir);
if (!relativeToPublic.startsWith("..") && !path.isAbsolute(relativeToPublic)) {
  throw new Error("PRIVATE_UPLOADS_DIR must not be inside UPLOADS_DIR (private files would become public).");
}
fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(privateUploadsDir, { recursive: true });

// ---------- keys ----------
// "/uploads/a.png" -> "uploads/a.png", "/private/b.pdf" -> "private/b.pdf"; anything else -> null.
// path.basename removes any "../" tricks, so a key can never point outside our two areas.
export function keyForStoredPath(storedPath) {
  if (typeof storedPath !== "string") return null;
  const name = path.basename(storedPath);
  if (!name || name.startsWith(".")) return null;
  if (storedPath.startsWith("/uploads/")) return `uploads/${name}`;
  if (storedPath.startsWith("/private/")) return `private/${name}`;
  return null;
}
const storedPathForKey = (key) => `/${key}`;

// A key's file on this computer (local driver).
function localPath(key) {
  const [area, name] = String(key).split("/");
  if (!name || path.basename(name) !== name) return null;
  if (area === "uploads") return path.join(uploadsDir, name);
  if (area === "private") return path.join(privateUploadsDir, name);
  return null;
}

// ---------- the S3 client ----------
let testClient = null;
// Tests hand in a stand-in client, so no real bucket is needed.
export function setS3ClientForTests(client) { testClient = client; }

let realClient = null;
function s3() {
  if (testClient) return testClient;
  if (!realClient) {
    realClient = new S3Client({
      region: process.env.S3_REGION || "auto",
      endpoint: process.env.S3_ENDPOINT || undefined,
      // Path-style addresses (endpoint/bucket/key) work with R2, MinIO and most S3-compatible stores.
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE ? process.env.S3_FORCE_PATH_STYLE === "true" : Boolean(process.env.S3_ENDPOINT),
      credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY },
    });
  }
  return realClient;
}
const bucket = () => process.env.S3_BUCKET;
const isMissing = (error) =>
  error?.name === "NoSuchKey" || error?.name === "NotFound" || error?.$metadata?.httpStatusCode === 404;

// ---------- the MongoDB (GridFS) store ----------
// Uses the app's existing database connection. A new bucket object is made if the connection
// changes (e.g. between test runs).
let gridBucket = null;
let gridDb = null;
function grid() {
  const db = mongoose.connection.db;
  if (!db) throw new Error("The database is not connected, so stored files cannot be reached");
  if (gridDb !== db) {
    gridBucket = new mongoose.mongo.GridFSBucket(db, { bucketName: "files" });
    gridDb = db;
  }
  return gridBucket;
}
// The newest stored copy of a key, or null.
const gridFile = (key) => grid().find({ filename: key }).sort({ uploadDate: -1 }).limit(1).next();
const gridInfo = (doc) => ({ size: doc.length ?? 0, lastModified: doc.uploadDate || null, contentType: doc.metadata?.contentType || "" });

// ---------- the operations every caller uses ----------

// Saves a file. buffer: its bytes; contentType: its MIME type.
export async function putFile(key, buffer, contentType) {
  if (usesDatabaseStorage()) {
    if (!keyForStoredPath(storedPathForKey(key))) throw new Error("Invalid storage key");
    // Never overwrite an existing file (names are random, so this only stops mistakes).
    if (await gridFile(key)) throw Object.assign(new Error("File already exists"), { code: "EEXIST" });
    await new Promise((resolve, reject) => {
      const upload = grid().openUploadStream(key, { metadata: { contentType: contentType || "" } });
      upload.once("finish", resolve);
      upload.once("error", reject);
      upload.end(buffer);
    });
    return;
  }
  if (usesObjectStorage()) {
    await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: buffer, ContentType: contentType }));
    return;
  }
  const full = localPath(key);
  if (!full) throw new Error("Invalid storage key");
  // "wx": never overwrite an existing file (names are random, so this only stops mistakes).
  await fs.promises.writeFile(full, buffer, { flag: "wx" });
}

// { size, lastModified } of a file, or null when it does not exist.
export async function statFile(key) {
  if (!key) return null;
  if (usesDatabaseStorage()) {
    const doc = await gridFile(key);
    return doc ? gridInfo(doc) : null;
  }
  if (usesObjectStorage()) {
    try {
      const head = await s3().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
      return { size: head.ContentLength ?? 0, lastModified: head.LastModified ? new Date(head.LastModified) : null, contentType: head.ContentType || "" };
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  }
  const full = localPath(key);
  const stats = full ? await fs.promises.stat(full).catch(() => null) : null;
  return stats?.isFile() ? { size: stats.size, lastModified: stats.mtime, contentType: "" } : null;
}

// { stream, size, contentType } to send a file, or null when it does not exist.
export async function readFileStream(key) {
  if (!key) return null;
  if (usesDatabaseStorage()) {
    const doc = await gridFile(key);
    if (!doc) return null;
    const { size, contentType } = gridInfo(doc);
    return { stream: grid().openDownloadStream(doc._id), size, contentType };
  }
  if (usesObjectStorage()) {
    try {
      const object = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
      return { stream: object.Body, size: object.ContentLength, contentType: object.ContentType || "" };
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  }
  const info = await statFile(key);
  if (!info) return null;
  return { stream: fs.createReadStream(localPath(key)), size: info.size, contentType: "" };
}

// Deletes a file. A file that is already gone is not an error.
// IMPORTANT: call this only after checking nobody else uses the file (utils/fileUsage.js).
export async function deleteFile(key) {
  if (!key) return;
  if (usesDatabaseStorage()) {
    for (const doc of await grid().find({ filename: key }).toArray()) {
      await grid().delete(doc._id).catch((error) => console.error("Could not delete upload:", error.message));
    }
    return;
  }
  if (usesObjectStorage()) {
    await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
    return;
  }
  const full = localPath(key);
  if (!full) return;
  await fs.promises.unlink(full).catch((error) => {
    if (error.code !== "ENOENT") console.error("Could not delete upload:", error.message);
  });
}

// Every file whose key starts with prefix (e.g. "private/" or "private/<userId>-"):
// [{ key, size, lastModified }].
export async function listFiles(prefix) {
  if (usesDatabaseStorage()) {
    const docs = await grid().find({ filename: { $regex: `^${escapeRegex(String(prefix))}` } }).toArray();
    return docs.map((doc) => ({ key: doc.filename, size: doc.length ?? 0, lastModified: doc.uploadDate || null }));
  }
  if (usesObjectStorage()) {
    const files = [];
    let ContinuationToken;
    do {
      const page = await s3().send(new ListObjectsV2Command({ Bucket: bucket(), Prefix: prefix, ContinuationToken }));
      for (const item of page.Contents || []) {
        files.push({ key: item.Key, size: item.Size ?? 0, lastModified: item.LastModified ? new Date(item.LastModified) : null });
      }
      ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
    } while (ContinuationToken);
    return files;
  }
  const [area, start = ""] = String(prefix).split("/");
  const dir = area === "uploads" ? uploadsDir : area === "private" ? privateUploadsDir : null;
  if (!dir) return [];
  const files = [];
  for (const name of await fs.promises.readdir(dir).catch(() => [])) {
    if (!name.startsWith(start)) continue;
    const stats = await fs.promises.stat(path.join(dir, name)).catch(() => null);
    if (stats?.isFile()) files.push({ key: `${area}/${name}`, size: stats.size, lastModified: stats.mtime });
  }
  return files;
}

// Sends a file as the answer to a request (used for public files and on-screen previews).
// Returns false when the file does not exist (nothing has been sent then).
export async function sendFile(res, key, { contentType, fileName, cacheControl } = {}) {
  const file = await readFileStream(key);
  if (!file) return false;
  res.set("Content-Type", contentType || file.contentType || "application/octet-stream");
  if (file.size != null) res.set("Content-Length", String(file.size));
  if (cacheControl) res.set("Cache-Control", cacheControl);
  if (fileName) res.set("Content-Disposition", contentDisposition(fileName));
  res.set("X-Content-Type-Options", "nosniff");
  await pipeline(file.stream, res);
  return true;
}

// ---------- short-lived signed download links ----------

// 'attachment; filename="..."' with a safe ASCII name plus the exact name for modern browsers.
export function contentDisposition(fileName) {
  const name = String(fileName || "document");
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

const linkSecret = () => {
  const secret = process.env.FILE_LINK_SECRET || process.env.JWT_SECRET;
  if (!secret) throw new Error("FILE_LINK_SECRET or JWT_SECRET is needed to sign download links");
  return `globentra-file-link:${secret}`;
};
const sign = (payload) => crypto.createHmac("sha256", linkSecret()).update(payload).digest("base64url");

// A link that downloads ONE file for a few minutes. Call it only after checking who may see it.
// Returns { url, expiresAt }. With S3 the url is the bucket's own signed address; locally it is
// a path on this API ("/files/signed/<token>"), which the frontend puts after the API address.
export async function signedDownloadLink(key, { fileName, contentType, seconds = SIGNED_LINK_SECONDS } = {}) {
  const expiresAt = new Date(Date.now() + seconds * 1000);
  if (usesObjectStorage()) {
    const url = await getSignedUrl(
      s3(),
      new GetObjectCommand({
        Bucket: bucket(), Key: key,
        ResponseContentDisposition: contentDisposition(fileName),
        ResponseContentType: contentType || undefined,
        ResponseCacheControl: "private, no-store",
      }),
      { expiresIn: seconds }
    );
    return { url, expiresAt };
  }
  const payload = Buffer.from(JSON.stringify({ k: key, e: expiresAt.getTime(), n: fileName || "document", t: contentType || "" })).toString("base64url");
  return { url: `/files/signed/${payload}.${sign(payload)}`, expiresAt };
}

// Checks a locally signed link. Returns { key, fileName, contentType } or null (bad or expired).
export function verifySignedToken(token) {
  const [payload, signature] = String(token || "").split(".");
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof data.e !== "number" || Date.now() > data.e) return null;
    if (!keyForStoredPath(storedPathForKey(data.k))) return null;
    return { key: data.k, fileName: data.n, contentType: data.t };
  } catch {
    return null;
  }
}
