import "dotenv/config";
import fs from "fs";
import path from "path";
import { putFile, privateUploadsDir, statFile, uploadsDir, usesObjectStorage } from "../utils/storage.js";
import { mimeForPath } from "../middleware/uploadMiddleware.js";

// Copies the files in this computer's upload folders into the S3/R2 bucket, so records that
// point at them ("/uploads/...", "/private/...") keep working after switching to STORAGE_DRIVER=s3.
// Changes no database record and deletes nothing. Files already in the bucket are skipped.
//
// In PowerShell, from E:\globentra\backend (the S3_* values are the bucket's, from Cloudflare):
//   $env:STORAGE_DRIVER = 's3'; $env:S3_BUCKET = '...'; $env:S3_ENDPOINT = 'https://<account-id>.r2.cloudflarestorage.com'
//   $env:S3_ACCESS_KEY_ID = '...'; $env:S3_SECRET_ACCESS_KEY = '...'
//   npm run storage:copy-to-bucket              -> DRY RUN: only lists what would be copied
//   npm run storage:copy-to-bucket -- --apply   -> really copies
const apply = process.argv.includes("--apply");

if (!usesObjectStorage()) {
  console.log("Set STORAGE_DRIVER=s3 and the S3_* settings first (see the comment at the top of this file).");
  process.exit(1);
}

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
console.log(`${apply ? "Copied" : "Would copy"} ${copied} file(s); ${skipped} already in the bucket.${apply ? "" : " Add -- --apply to copy."}`);
