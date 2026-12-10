// Command line: remove leftover TEST accounts (emails at example.com, a domain reserved for
// examples, so no real person can own one) from the database in MONGODB_URI.
//
//   npm run cleanup:example-accounts             -> DRY RUN: lists them and what they have
//   npm run cleanup:example-accounts -- --apply  -> removes them with all their data
//
// Each account is removed exactly like "Delete my account" does (utils/accountDeletion.js):
// applications, saved items, notifications, requests and their files, community posts; orders
// are kept as anonymous financial records. Admin accounts are never touched.
import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/user.js";
import Application from "../models/application.js";
import DocumentRequest from "../models/documentRequest.js";
import Order from "../models/order.js";
import { removeUserAndData } from "../utils/accountDeletion.js";

export const EXAMPLE_EMAIL = /@example\.com$/i;

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    const users = await User.find({ email: EXAMPLE_EMAIL, role: { $ne: "admin" } }).select("email createdAt").sort({ createdAt: 1 }).lean();
    console.log(`Database: ${mongoose.connection.db.databaseName}`);
    console.log(`Test accounts (@example.com, not admins): ${users.length}`);
    for (const u of users) {
      const [apps, requests, orders] = await Promise.all([
        Application.countDocuments({ user: u._id }), DocumentRequest.countDocuments({ user: u._id }), Order.countDocuments({ user: u._id }),
      ]);
      console.log(`  ${u.email.padEnd(34)} created ${u.createdAt.toISOString().slice(0, 10)}  applications ${apps}, requests ${requests}, orders ${orders}`);
    }
    if (!process.argv.includes("--apply")) {
      console.log("\nDRY RUN: nothing was changed. Run again with --apply to remove them.");
      return;
    }
    for (const u of users) await removeUserAndData(u._id);
    console.log(`\nRemoved ${users.length} test account(s) and their data.`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Cleanup failed:", error.message);
  process.exitCode = 1;
});
