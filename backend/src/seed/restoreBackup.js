// Command line: check or restore an encrypted backup made by `npm run backup` (Phase 4).
//
//   npm run backup:restore -- <file> --check
//       Opens the backup and checks it is complete. Needs no database at all.
//   npm run backup:restore -- <file>
//       Restores it into RESTORE_MONGODB_URI, which must be an EMPTY database
//       (for example a new free Atlas cluster, or a local MongoDB).
//
// Needs BACKUP_PASSPHRASE. It never uses MONGODB_URI, so it cannot write into the live
// database by accident, and it refuses any database that already has data.
import "dotenv/config";
import mongoose from "mongoose";
import { inspectBackup, restoreBackup } from "../utils/backup.js";

async function main() {
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith("--"));
  if (!file) throw new Error("Give the backup file: npm run backup:restore -- <file> [--check]");
  if (!process.env.BACKUP_PASSPHRASE) throw new Error("Set BACKUP_PASSPHRASE");

  const show = ({ meta, counts }, verb) => {
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    console.log(`${verb} backup from ${meta.createdAt}: ${total} documents in ${Object.keys(counts).length} collections.`);
    for (const [name, n] of Object.entries(counts)) console.log(`  ${name.padEnd(28)} ${n}`);
  };

  if (args.includes("--check")) {
    show(await inspectBackup(file, process.env.BACKUP_PASSPHRASE), "OK: complete");
    return;
  }

  const uri = process.env.RESTORE_MONGODB_URI;
  if (!uri) throw new Error("Set RESTORE_MONGODB_URI to an EMPTY database to restore into");
  if (process.env.MONGODB_URI && uri === process.env.MONGODB_URI) {
    throw new Error("RESTORE_MONGODB_URI is the live database. Restore into an empty one, then switch over.");
  }
  await mongoose.connect(uri);
  try {
    show(await restoreBackup(file, process.env.BACKUP_PASSPHRASE, mongoose.connection.db), "Restored");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Restore failed:", error.message);
  process.exitCode = 1;
});
