// Command line: the presentation demo on the LIVE site (the database in MONGODB_URI).
// The logic lives in src/utils/demoSeed.js (tested in tests/demoSeed.test.js).
//
//   npm run demo:live                    -> shows what is there now
//   npm run demo:live -- --add           -> adds 4 demo students (example.com) with applications at
//                                           every stage, and 6 FICTIONAL listings as DRAFTS (hidden)
//   npm run demo:live -- --publish       -> shows the fictional listings to everyone (for the demo)
//   npm run demo:live -- --unpublish     -> hides them again (back to drafts)
//   npm run demo:live -- --remove        -> removes the demo students and the fictional listings
//
// Fictional listings are recognised by their links (https://example.com/demo/...), demo students
// by their example.com emails. Nothing else on the site is changed.
// Demo password: DEMO_PASSWORD (required for --add). There is no built-in default, because the
// code is public: a default written here would let anyone sign in to the demo accounts.
import "dotenv/config";
import mongoose from "mongoose";
import { addLiveDemo, liveDemoStatus, removeLiveDemo, setLiveDemoPublished } from "../utils/demoSeed.js";

async function main() {
  const args = process.argv.slice(2);
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    if (args.includes("--add")) {
      const password = process.env.DEMO_PASSWORD;
      if (!password || password.length < 12) {
        throw new Error("Set DEMO_PASSWORD in backend/.env (at least 12 characters) before --add.");
      }
      const result = await addLiveDemo({ password });
      console.log(`Added ${result.opportunities} fictional listings (as DRAFTS: hidden) and ${result.applications} applications.`);
      console.log("Demo students (password: your DEMO_PASSWORD):");
      for (const email of result.students) console.log(`  ${email}`);
      console.log("\nBefore the presentation: npm run demo:live -- --publish");
    } else if (args.includes("--publish")) {
      console.log(`Published ${await setLiveDemoPublished(true)} fictional listings: everyone can see them now.`);
      console.log("Afterwards: npm run demo:live -- --unpublish");
    } else if (args.includes("--unpublish")) {
      console.log(`Hid ${await setLiveDemoPublished(false)} fictional listings (back to drafts).`);
    } else if (args.includes("--remove")) {
      const result = await removeLiveDemo();
      console.log(`Removed ${result.students} demo students and ${result.opportunities} fictional listings.`);
    }
    const s = await liveDemoStatus();
    console.log(`\nNow on this site: ${s.students} demo students, ${s.published} fictional listings PUBLIC, ${s.drafts} hidden.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Demo failed:", error.message);
  process.exitCode = 1;
});
