import "dotenv/config";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { putFile, privateUploadsDir, statFile, uploadsDir, usesDatabaseStorage, usesRemoteStorage } from "../utils/storage.js";
import { mimeForPath } from "../middleware/uploadMiddleware.js";

// Copies the files in this computer's upload folders into the chosen store, so records that
// point at them ("/uploads/...", "/private/...") keep working after switching to
// STORAGE_DRIVER=mongodb (the database) or STORAGE_DRIVER=s3 (an S3/R2 bucket).
// Changes no database record and deletes nothing. Files already in the store are skipped.
//
// In PowerShell, from E:\globentra\backend:
//   MongoDB: $env:STORAGE_DRIVER = 'mongodb'   (uses MONGODB_URI from .env)
//   S3/R2:   $env:STORAGE_DRIVER = 's3'; $env:S3_BUCKET = '...'; $env:S3_ENDPOINT = 'https://<account-id>.r2.cloudflarestorage.com'
//            $env:S3_ACCESS_KEY_ID = '...'; $env:S3_SECRET_ACCESS_KEY = '...'
//   npm run storage:copy-to-bucket              -> DRY RUN: only lists what would be copied
//   npm run storage:copy-to-bucket -- --apply   -> really copies
const apply = process.argv.includes("--apply");

if (!usesRemoteStorage()) {
  console.log("Set STORAGE_DRIVER=mongodb or STORAGE_DRIVER=s3 first (see the comment at the top of this file).");
  process.exit(1);
}
if (usesDatabaseStorage()) await mongoose.connect(process.env.MONGODB_URI);
const where = usesDatabaseStorage() ? "the database" : "the bucket";

let copied = 0;
let skipped = 0;
for (const [area, dir] of [["uploads", uploadsDir], ["private", privateUploadsDir]]) {
  for (const name of await fs.promises.readdir(dir).catch(() => [])) {
    const full = path.join(dir, name);
    if (name.startsWith(".") || !(await fs.promises.stat(full)).isFile()) continue;
    const key = `${area}/${name}`;
    if (await statFile(key)) { skipped += 1; continue; }
    if (apply) await putFile(key, await fs.promises.readFile(full), mimeForPath(name) || "application/octet-stream");
    copied += 1;
    console.log(`${apply ? "copied" : "would copy"}: ${key}`);
  }
}
console.log(`${apply ? "Copied" : "Would copy"} ${copied} file(s) to ${where}; ${skipped} already there.${apply ? "" : " Add -- --apply to copy."}`);
if (usesDatabaseStorage()) await mongoose.disconnect();
