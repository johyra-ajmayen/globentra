// Command line for the one-time migration of pre-Module-1 public drafts into private storage.
// The logic lives in src/utils/migratePrivateDrafts.js (tested in tests/migration.test.js).
//
//   npm run migrate:private-drafts                -> DRY RUN: only reports, changes nothing
//   npm run migrate:private-drafts -- --apply     -> migrates, and writes a log file
//   npm run migrate:private-drafts -- --rollback migration-logs/<file>.json  -> undoes it
//
// Tip: stop the backend server while applying, so nobody edits a request at the same moment
// (the script is safe anyway: it only updates records that still point at the old file).
import "dotenv/config"; // must be first: the upload folders are read from .env when modules load
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { LOG_DIR, applyMigration, planMigration, rollbackMigration } from "../utils/migratePrivateDrafts.js";

async function main() {
  const args = process.argv.slice(2);
  const rollbackIndex = args.indexOf("--rollback");
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    if (rollbackIndex !== -1) {
      const logFile = args[rollbackIndex + 1];
      if (!logFile) throw new Error("Give the log file: --rollback migration-logs/<file>.json");
      const log = JSON.parse(fs.readFileSync(logFile, "utf8"));
      console.log(`Rolled back ${await rollbackMigration(log)} file reference(s).`);
      return;
    }

    const items = await planMigration();
    const ready = items.filter((i) => !i.problem);
    const skipped = items.filter((i) => i.problem);
    console.log(`Public request files found: ${items.length} (ready to migrate: ${ready.length}, skipped: ${skipped.length})`);
    for (const i of items) {
      console.log(`  ${i.problem ? "SKIP" : "MOVE"}  request ${i.requestId}  ${i.field}  ${i.oldUrl}${i.problem ? `  (${i.problem})` : ""}`);
    }

    if (!args.includes("--apply")) {
      console.log("\nDRY RUN: nothing was changed. Run again with --apply to migrate.");
      return;
    }
    if (ready.length === 0) {
      console.log("Nothing to migrate.");
      return;
    }

    const log = await applyMigration(items);
    fs.mkdirSync(LOG_DIR, { recursive: true });
    const logFile = path.join(LOG_DIR, `private-drafts-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
    fs.writeFileSync(logFile, JSON.stringify(log, null, 2));
    const migrated = log.filter((e) => e.status === "migrated");
    console.log(
      `\nMigrated ${migrated.length}; public copies deleted: ${migrated.filter((e) => e.publicDeleted).length}; ` +
        `kept (still used elsewhere): ${migrated.filter((e) => !e.publicDeleted).length}.`
    );
    console.log(`Log written to ${path.relative(process.cwd(), logFile)} (keep it: --rollback needs it).`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Migration failed:", error.message);
  process.exitCode = 1;
});
