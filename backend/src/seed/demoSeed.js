// Command line: fill the separate DEMO database with fictional universities, scholarships and
// students (Phase 4). The logic lives in src/utils/demoSeed.js (tested in tests/demoSeed.test.js).
//
//   npm run demo:seed              -> fills "globentra-demo" (must be empty)
//   npm run demo:seed -- --reset   -> empties the demo database first, then fills it again
//
// The demo database is DEMO_MONGODB_URI, or, if that is not set, your MONGODB_URI with the
// database name changed to "globentra-demo" (same Atlas cluster, separate data). It refuses any
// database whose name does not contain "demo", so it can never touch the live site's data.
// Demo password: DEMO_PASSWORD, or "Demo-Globentra-2026" (these are made-up accounts).
import "dotenv/config";
import mongoose from "mongoose";
import { databaseName, demoUri, resetDemo, seedDemo } from "../utils/demoSeed.js";

async function main() {
  const uri = demoUri();
  const password = process.env.DEMO_PASSWORD || "Demo-Globentra-2026";
  await mongoose.connect(uri);
  try {
    console.log(`Demo database: ${databaseName(uri)}`);
    if (process.argv.includes("--reset")) {
      await resetDemo();
      console.log("Emptied the demo database.");
    }
    const summary = await seedDemo({ password });
    console.log(`Added ${summary.opportunities} fictional opportunities, ${summary.applications} applications and ${summary.guides} published country guides.`);
    console.log(`\nDemo accounts (password: ${process.env.DEMO_PASSWORD ? "your DEMO_PASSWORD" : password}):`);
    for (const p of summary.people) console.log(`  ${p.role.padEnd(9)} ${p.email.padEnd(28)} ${p.name}`);
    console.log("\nStart the site on it with: npm run demo:server   (and the frontend with npm run dev)");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Demo seed failed:", error.message);
  process.exitCode = 1;
});
