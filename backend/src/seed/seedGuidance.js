import "dotenv/config";
import mongoose from "mongoose";
import { addStarterFaqs } from "../utils/guidanceSeed.js";

// Adds the starter FAQs (English + Bangla) to the "FAQs & guidance" page.
// Run with: npm run seed:guidance
// Safe to run again: an FAQ that is already there is never changed, so admin edits are kept.
const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const { added, existing } = await addStarterFaqs();
    console.log(`FAQs: ${added} added, ${existing} already there.`);
  } catch (error) {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

run();
