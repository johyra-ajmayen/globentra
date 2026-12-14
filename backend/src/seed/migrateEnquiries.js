// Command line for the one-time upgrade of older service requests to enquiry cases (references,
// statuses, history; removes the waitlist's one-request-per-email index). The logic lives in
// src/utils/migrateEnquiries.js (tested in tests/enquiries.test.js). Nothing is deleted.
//
//   npm run migrate:enquiries                -> DRY RUN: only reports, changes nothing
//   npm run migrate:enquiries -- --apply     -> changes them, and writes a log file
//   npm run migrate:enquiries -- --rollback migration-logs/<file>.json  -> puts the old values back
import "dotenv/config";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { applyEnquiryMigration, planEnquiryMigration, rollbackEnquiryMigration } from "../utils/migrateEnquiries.js";
import { LOG_DIR } from "../utils/migratePrivateDrafts.js";

async function main() {
  const args = process.argv.slice(2);
  const rollbackIndex = args.indexOf("--rollback");
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    if (rollbackIndex !== -1) {
      const logFile = args[rollbackIndex + 1];
      if (!logFile) throw new Error("Give the log file: --rollback migration-logs/<file>.json");
      const log = JSON.parse(fs.readFileSync(logFile, "utf8"));
      console.log(`Put back the old values of ${await rollbackEnquiryMigration(log)} request(s).`);
      return;
    }

    const plan = await planEnquiryMigration();
    console.log(`Requests to upgrade: ${plan.entries.length}`);
    for (const e of plan.entries) {
      // No names or emails in the output: the service, date and status are enough to check.
      console.log(`  ${String(e._id)}  ${e.service.padEnd(10)} ${new Date(e.createdAt).toISOString().slice(0, 10)}  ${e.status}${e.reference ? `  (${e.reference})` : ""}`);
    }
    console.log(plan.dropIndex ? "The old one-request-per-email index will be removed." : "The old one-request-per-email index is not there.");
    if (!args.includes("--apply")) {
      console.log("\nDRY RUN: nothing was changed. Run again with --apply to change them.");
      return;
    }
    if (!plan.entries.length && !plan.dropIndex) {
      console.log("Nothing to change.");
      return;
    }
    const log = await applyEnquiryMigration(plan);
    fs.mkdirSync(LOG_DIR, { recursive: true });
    const logFile = path.join(LOG_DIR, `enquiries-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
    fs.writeFileSync(logFile, JSON.stringify(log, null, 2));
    console.log(`\nUpgraded ${log.entries.length} request(s)${log.droppedIndex ? " and removed the old index" : ""}.`);
    console.log(`Log written to ${logFile} (use it with --rollback to undo).`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Enquiry migration failed:", error.message);
  process.exitCode = 1;
});
