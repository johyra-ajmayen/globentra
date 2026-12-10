// Command line: copy your real admin account(s) into the DEMO database (Phase 4), so you can
// sign in to the demo with the same email, password and two-step sign-in as on the live site.
//
//   npm run demo:copy-admins
//
// Reads admins from MONGODB_URI (read only) and writes them into the demo database
// (src/utils/demoSeed.js -> demoUri). Nothing is printed except names and whether two-step codes
// will work here. Run it again after `npm run demo:seed -- --reset`, which empties the demo.
//
// Two-step sign-in: the secret is stored encrypted with TWO_FACTOR_ENCRYPTION_KEY (or JWT_SECRET).
// If this computer's .env has a different key than Render, codes from your phone cannot be
// checked here; your recovery codes still work (they do not depend on the key).
import "dotenv/config";
import mongoose from "mongoose";
import { databaseName, demoUri } from "../utils/demoSeed.js";
import { decryptSecret } from "../utils/twoFactor.js";

async function main() {
  const demo = demoUri(); // refuses the live database
  const live = await mongoose.createConnection(process.env.MONGODB_URI).asPromise();
  const target = await mongoose.createConnection(demo).asPromise();
  try {
    // The raw documents, with every field (password hash, encrypted secret, recovery-code hashes).
    const admins = await live.db.collection("users").find({ role: "admin", isActive: { $ne: false } }).toArray();
    if (admins.length === 0) throw new Error("No active admin accounts in the live database");

    for (const admin of admins) {
      await target.db.collection("users").deleteMany({ $or: [{ _id: admin._id }, { email: admin.email }] });
      await target.db.collection("users").insertOne(admin);

      let twoStep = "not turned on (you will be asked to set it up)";
      if (admin.twoFactor?.enabled && admin.twoFactor?.secret) {
        try {
          decryptSecret(admin.twoFactor.secret);
          twoStep = "codes from your phone work here";
        } catch {
          twoStep = "codes from your phone CANNOT be checked on this computer (different key); use a recovery code";
        }
      }
      console.log(`Copied ${admin.fullName} into "${databaseName(demo)}". Two-step sign-in: ${twoStep}.`);
    }
  } finally {
    await live.close();
    await target.close();
  }
}

main().catch((error) => {
  console.error("Copying the admin failed:", error.message);
  process.exitCode = 1;
});
