// How full the database is (Phase 4: storage warning). MongoDB Atlas's free tier holds 512 MB in
// all, and since uploads live in the database too (GridFS bucket "files", utils/storage.js) a full
// database would stop sign-ups, applications and uploads at once. The admin dashboard shows this
// and warns from 80%.
//
// "Used" is data + indexes, the size Atlas shows as the cluster's data size. It is an estimate:
// Atlas may count a little differently, so the warning starts early.
import mongoose from "mongoose";

const MB = 1024 * 1024;
export const WARN_AT = 80; // per cent: "getting full"
export const CRITICAL_AT = 95; // per cent: "almost full, act now"

// DB_SIZE_LIMIT_MB: the plan's limit; 512 = Atlas free tier. Bad values fall back to 512.
export function sizeLimitMb() {
  const value = Number(process.env.DB_SIZE_LIMIT_MB);
  return Number.isFinite(value) && value > 0 ? value : 512;
}

export function storageLevel(percent) {
  if (percent >= CRITICAL_AT) return "critical";
  if (percent >= WARN_AT) return "warning";
  return "ok";
}

// Returns { usedMb, limitMb, percent, level, filesMb }, or null if the database will not say
// (the dashboard then shows "not available" instead of failing).
export async function getStorageUsage() {
  try {
    const db = mongoose.connection.db;
    const stats = await db.stats();
    const used = (stats.dataSize || 0) + (stats.indexSize || 0);

    // The uploaded files' share: their total length as recorded by GridFS.
    const [files] = await db.collection("files.files").aggregate([{ $group: { _id: null, bytes: { $sum: "$length" } } }]).toArray();

    const limitMb = sizeLimitMb();
    const usedMb = Math.round((used / MB) * 10) / 10;
    const percent = Math.min(100, Math.round((used / (limitMb * MB)) * 1000) / 10);
    return {
      usedMb,
      limitMb,
      percent,
      level: storageLevel(percent),
      filesMb: Math.round(((files?.bytes || 0) / MB) * 10) / 10,
    };
  } catch (error) {
    console.error("Storage usage error:", error.message);
    return null;
  }
}
