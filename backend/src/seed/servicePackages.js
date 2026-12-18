// Command line: the starting service packages on the site in MONGODB_URI. The logic lives in
// src/utils/servicePackagesSeed.js (tested in tests/servicePackages.test.js).
//
//   npm run packages              -> shows what is there now
//   npm run packages -- --add     -> adds the starting packages that are missing (published)
//   npm run packages -- --remove  -> removes only the packages this command added
//
// Nothing else on the site is changed. Admins can edit prices, hide or delete any package
// afterwards in Admin -> Pricing.
import "dotenv/config";
import mongoose from "mongoose";
import { addStarterPackages, removeStarterPackages, starterPackagesStatus } from "../utils/servicePackagesSeed.js";

async function main() {
  const args = process.argv.slice(2);
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    if (args.includes("--add")) {
      const r = await addStarterPackages();
      console.log(`Added ${r.added} service packages (${r.skipped} were already there).`);
    } else if (args.includes("--remove")) {
      console.log(`Removed ${(await removeStarterPackages()).removed} starting service packages.`);
    }
    const s = await starterPackagesStatus();
    console.log(`\nNow on this site: ${s.total} service packages (${s.published} published, ${s.starter} from the starting set).`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Service packages failed:", error.message);
  process.exitCode = 1;
});
