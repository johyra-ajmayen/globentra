// Command line for the one-time change of date-only deadlines to "23:59 in the listing's time
// zone" (Phase 2, task 11). The logic lives in src/utils/migrateDeadlines.js (tested in
// tests/deadlines.test.js).
//
//   npm run migrate:deadlines                -> DRY RUN: only reports, changes nothing
//   npm run migrate:deadlines -- --apply     -> changes them, and writes a log file
//   npm run migrate:deadlines -- --rollback migration-logs/<file>.json  -> undoes it
import "dotenv/config";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { applyDeadlineMigration, planDeadlineMigration, rollbackDeadlineMigration } from "../utils/migrateDeadlines.js";
import { LOG_DIR } from "../utils/migratePrivateDrafts.js";
import { zonedParts } from "../utils/timeZones.js";

async function main() {
  const args = process.argv.slice(2);
  const rollbackIndex = args.indexOf("--rollback");
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    if (rollbackIndex !== -1) {
      const logFile = args[rollbackIndex + 1];
      if (!logFile) throw new Error("Give the log file: --rollback migration-logs/<file>.json");
      const log = JSON.parse(fs.readFileSync(logFile, "utf8"));
      console.log(`Rolled back ${await rollbackDeadlineMigration(log)} deadline(s).`);
      return;
    }

    const plan = await planDeadlineMigration();
    console.log(`Deadlines without a time zone: ${plan.length}`);
    for (const item of plan) {
      const local = zonedParts(item.to, item.timeZone);
      console.log(`  ${item.collection.padEnd(13)} ${item.id}  ${item.from.toISOString().slice(0, 10)} -> ${local.date} ${local.time} ${item.timeZone}  ${item.title}`);
    }
    if (!args.includes("--apply")) {
      console.log("\nDRY RUN: nothing was changed. Run again with --apply to change them.");
      return;
    }
    if (plan.length === 0) {
      console.log("Nothing to change.");
      return;
    }
    const log = await applyDeadlineMigration(plan);
    fs.mkdirSync(LOG_DIR, { recursive: true });
    const logFile = path.join(LOG_DIR, `deadlines-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
    fs.writeFileSync(logFile, JSON.stringify(log, null, 2));
    console.log(`\nChanged ${log.filter((e) => e.status === "migrated").length}, skipped ${log.filter((e) => e.status === "skipped").length}.`);
    console.log(`Log written to ${logFile} (use it with --rollback to undo).`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Deadline migration failed:", error.message);
  process.exitCode = 1;
});
