// Command line: the starter set of service options (medical, travel, jobs, academic,
// relocation) on the site in MONGODB_URI. The logic lives in src/utils/serviceOptionsSeed.js
// (tested in tests/serviceOptions.test.js).
//
//   npm run services:sample              -> shows what is there now
//   npm run services:sample -- --add     -> adds the starter options (published)
//   npm run services:sample -- --more    -> adds the second set (skips titles already there)
//   npm run services:sample -- --remove  -> removes the starter options
//   npm run services:sample -- --bangla  -> adds the Bangla versions to starter options added before them
//
// Nothing else on the site is changed. Admins can edit, hide or delete any option afterwards
// in Admin -> Service options.
import "dotenv/config";
import mongoose from "mongoose";
import { addBanglaToServiceOptionsSample, addMoreServiceOptions, addServiceOptionsSample, removeServiceOptionsSample, serviceOptionsSampleStatus } from "../utils/serviceOptionsSeed.js";

async function main() {
  const args = process.argv.slice(2);
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    if (args.includes("--add")) {
      console.log(`Added ${(await addServiceOptionsSample()).options} service options.`);
    } else if (args.includes("--more")) {
      const r = await addMoreServiceOptions();
      console.log(`Added ${r.options} more service options (${r.skipped} were already there).`);
    } else if (args.includes("--bangla")) {
      console.log(`Added the Bangla version to ${(await addBanglaToServiceOptionsSample()).options} starter service options.`);
    } else if (args.includes("--remove")) {
      console.log(`Removed ${(await removeServiceOptionsSample()).options} starter service options.`);
    }
    const s = await serviceOptionsSampleStatus();
    console.log(`\nNow on this site: ${s.total} service options (${s.sample} from the starter set, ${s.bangla} of them in Bangla too).`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Service options failed:", error.message);
  process.exitCode = 1;
});
