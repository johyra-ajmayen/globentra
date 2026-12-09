// Command line: add the starter "after an offer" lists to the country guides already in the
// database. The logic lives in src/utils/fillAfterOffer.js (tested in tests/countryGuides.test.js).
//
//   npm run fill:after-offer                 -> DRY RUN: only reports, changes nothing
//   npm run fill:after-offer -- --apply      -> fills the empty lists, and writes a log file
//   npm run fill:after-offer -- --rollback migration-logs/<file>.json  -> undoes it
//
// Only lists that are empty in both languages are filled; nothing an admin wrote is replaced.
// Admins should still read the new lists in Admin -> Country guides.
import "dotenv/config";
import fs from "fs";
import path from "path";
import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import { applyAfterOfferFill, planAfterOfferFill, rollbackAfterOfferFill } from "../utils/fillAfterOffer.js";
import { LOG_DIR } from "../utils/migratePrivateDrafts.js";

async function main() {
  const args = process.argv.slice(2);
  const rollbackIndex = args.indexOf("--rollback");
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    if (rollbackIndex !== -1) {
      const logFile = args[rollbackIndex + 1];
      if (!logFile) throw new Error("Give the log file: --rollback migration-logs/<file>.json");
      const plan = JSON.parse(fs.readFileSync(logFile, "utf8"));
      console.log(`Emptied ${await rollbackAfterOfferFill(plan)} list(s) again.`);
      return;
    }

    const starters = JSON.parse(await readFile(new URL("./guides/country-guides.json", import.meta.url), "utf8"));
    const plan = await planAfterOfferFill(starters);
    console.log(`Guides with empty after-offer lists: ${plan.length}`);
    for (const item of plan) {
      const parts = Object.entries(item.parts).map(([part, { en }]) => `${part} (${en.length})`).join(", ");
      console.log(`  ${item.country.padEnd(16)} ${parts}`);
    }
    if (!args.includes("--apply")) {
      console.log("\nDRY RUN: nothing was changed. Run again with --apply to fill them.");
      return;
    }
    if (plan.length === 0) {
      console.log("Nothing to change.");
      return;
    }
    const lists = await applyAfterOfferFill(plan);
    fs.mkdirSync(LOG_DIR, { recursive: true });
    const logFile = path.join(LOG_DIR, `after-offer-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
    fs.writeFileSync(logFile, JSON.stringify(plan, null, 2));
    console.log(`\nFilled ${lists} list(s).`);
    console.log(`Log written to ${logFile} (use it with --rollback to undo).`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Filling the after-offer lists failed:", error.message);
  process.exitCode = 1;
});
