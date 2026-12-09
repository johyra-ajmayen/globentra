// Command line: make an encrypted backup of the database (Phase 4). The logic lives in
// src/utils/backup.js (tested in tests/backup.test.js). The weekly GitHub Actions backup
// (.github/workflows/backup.yml) runs this same command.
//
//   npm run backup                 -> writes backups/globentra-<date>.backup
//   npm run backup -- <file>       -> writes to that file instead
//
// Needs (in .env or the environment; never printed):
//   BACKUP_PASSPHRASE   at least 16 characters. Keep it somewhere safe: without it the
//                       backups cannot be opened, by anyone.
//   BACKUP_MONGODB_URI  a read-only database user (recommended); falls back to MONGODB_URI.
import "dotenv/config";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { createBackup } from "../utils/backup.js";

async function main() {
  const uri = process.env.BACKUP_MONGODB_URI || process.env.MONGODB_URI;
  if (!uri) throw new Error("Set BACKUP_MONGODB_URI (or MONGODB_URI)");
  if (!process.env.BACKUP_PASSPHRASE) throw new Error("Set BACKUP_PASSPHRASE");

  const outPath = process.argv[2] || path.join("backups", `globentra-${new Date().toISOString().replace(/[:.]/g, "-")}.backup`);
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });

  await mongoose.connect(uri);
  try {
    const { counts, bytes } = await createBackup(mongoose.connection.db, outPath, process.env.BACKUP_PASSPHRASE);
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    console.log(`Backed up ${total} documents in ${Object.keys(counts).length} collections (${Math.max(1, Math.round(bytes / 1024))} KB, encrypted).`);
    for (const [name, n] of Object.entries(counts)) console.log(`  ${name.padEnd(28)} ${n}`);
    console.log(`Saved to ${outPath}`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Backup failed:", error.message);
  process.exitCode = 1;
});
