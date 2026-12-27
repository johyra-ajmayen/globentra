// Command line: the presentation demo on the LIVE site (the database in MONGODB_URI).
// The logic lives in src/utils/demoSeed.js (tested in tests/demoSeed.test.js).
//
//   npm run demo:live                    -> shows what is there now
//   npm run demo:live -- --add           -> adds 4 demo students with applications at
//                                           every stage, and 6 FICTIONAL listings as DRAFTS (hidden)
//   npm run demo:live -- --publish       -> shows the fictional listings to everyone (for the demo)
//   npm run demo:live -- --unpublish     -> hides them again (back to drafts)
//   npm run demo:live -- --pin           -> keeps the 6 listings at the top of the Opportunities page
//   npm run demo:live -- --unpin         -> back to the normal order
//   npm run demo:live -- --add-enquiries -> only the 5 demo customers, one per service,
//                                           each with a service enquiry at a different stage (also
//                                           part of --add; use this when the students are there already)
//   npm run demo:live -- --add-students  -> only the 4 students, using the listings already there
//                                           (the listings are not changed)
//   npm run demo:live -- --add-staff     -> only the staff team, one for every service (Mehnaz:
//                                           medical and travel; then jobs, academic, relocation; also part of --add)
//   npm run demo:live -- --add-orders    -> unpaid orders to pay during the presentation: the order
//                                           for the accepted academic quote, and two new requests
//                                           where a customer accepted a package (nothing is paid)
//   npm run demo:live -- --remove        -> removes the demo students, the demo customers with their
//                                           enquiries, the staff member and the fictional listings
//
// Fictional listings are recognised by their portal links (/apply/<key>), the accounts by their
// emails. Nothing else on the site is changed.
// SEED_INBOX: GLOBENTRA's own mailbox (e.g. the Gmail the site sends from). The accounts then get
// aliases of it ("team+shirin.akter@gmail.com"), so their emails land in that inbox. Use the same
// value for --add and --remove. DEMO_SITE_URL: the live website, when running on a laptop.
// Demo password: DEMO_PASSWORD (required for --add). There is no built-in default, because the
// code is public: a default written here would let anyone sign in to the demo accounts.
import "dotenv/config";
import mongoose from "mongoose";
import {
  addDemoEnquiries, addDemoStaff, addUnpaidOrders, addLiveDemo, addLiveStudents, demoEnquiryStatus, demoStaffStatus, liveDemoStatus, removeDemoEnquiries, removeDemoStaff,
  removeLiveDemo, setLiveDemoPinned, setLiveDemoPublished,
} from "../utils/demoSeed.js";

const demoPassword = () => {
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 12) throw new Error("Set DEMO_PASSWORD in backend/.env (at least 12 characters) before adding the demo.");
  return password;
};
const printStaff = (result) => {
  for (const email of result.existing) console.log(`The staff member ${email} is already on this site.`);
  for (const email of result.taken) console.log(`${email} is used by another account; it was not changed.`);
  if (!result.added.length) return;
  console.log("Added staff members (password: your DEMO_PASSWORD):");
  for (const email of result.added) console.log(`  ${email}`);
  console.log("  The first sign-in asks them to turn on two-step sign-in with an authenticator app.");
};
const printEnquiries = (result) => {
  if (!result.customers.length) { console.log("The demo customers are already on this site."); return; }
  console.log(`Added ${result.enquiries.length} demo enquiries: ${result.enquiries.join(", ")}`);
  console.log("Demo customers (password: your DEMO_PASSWORD):");
  for (const email of result.customers) console.log(`  ${email}`);
};

async function main() {
  const args = process.argv.slice(2);
  await mongoose.connect(process.env.MONGODB_URI);
  try {
    if (args.includes("--add-orders")) {
      const added = await addUnpaidOrders();
      if (!added.length) console.log("Nothing to add: the unpaid orders are there already (or the customers and packages are missing).");
      for (const o of added) console.log(`Added an unpaid order for ${o.reference}: BDT ${o.amount.toLocaleString("en-US")}`);
    } else if (args.includes("--add-students")) {
      const result = await addLiveStudents({ password: demoPassword() });
      console.log(`Added ${result.applications} applications. Students (password: your DEMO_PASSWORD):`);
      for (const email of result.students) console.log(`  ${email}`);
    } else if (args.includes("--add-staff")) {
      printStaff(await addDemoStaff({ password: demoPassword() }));
    } else if (args.includes("--add-enquiries")) {
      printEnquiries(await addDemoEnquiries({ password: demoPassword() }));
    } else if (args.includes("--add")) {
      const password = demoPassword();
      const result = await addLiveDemo({ password });
      console.log(`Added ${result.opportunities} fictional listings (as DRAFTS: hidden) and ${result.applications} applications.`);
      console.log("Demo students (password: your DEMO_PASSWORD):");
      for (const email of result.students) console.log(`  ${email}`);
      printEnquiries(await addDemoEnquiries({ password }));
      printStaff(await addDemoStaff({ password }));
      console.log("\nBefore the presentation: npm run demo:live -- --publish");
    } else if (args.includes("--publish")) {
      console.log(`Published ${await setLiveDemoPublished(true)} fictional listings: everyone can see them now.`);
      console.log("Afterwards: npm run demo:live -- --unpublish");
    } else if (args.includes("--unpin")) {
      console.log(`Unpinned ${await setLiveDemoPinned(false)} listings: they follow the normal order again.`);
    } else if (args.includes("--pin")) {
      console.log(`Pinned ${await setLiveDemoPinned(true)} listings to the top of the Opportunities page.`);
    } else if (args.includes("--unpublish")) {
      console.log(`Hid ${await setLiveDemoPublished(false)} fictional listings (back to drafts).`);
    } else if (args.includes("--remove")) {
      const result = await removeLiveDemo();
      console.log(`Removed ${result.students} demo students and ${result.opportunities} fictional listings.`);
      const enquiries = await removeDemoEnquiries();
      console.log(`Removed ${enquiries.customers} demo customers and ${enquiries.enquiries} demo enquiries.`);
      console.log(`Removed ${await removeDemoStaff()} staff member(s).`);
    }
    const s = await liveDemoStatus();
    const e = await demoEnquiryStatus();
    console.log(`\nNow on this site: ${s.students} demo students, ${s.published} fictional listings PUBLIC, ${s.drafts} hidden,`);
    console.log(`  ${e.customers} demo customers, ${e.enquiries} demo enquiries and ${await demoStaffStatus()} staff member(s).`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error("Demo failed:", error.message);
  process.exitCode = 1;
});
