import "dotenv/config";
import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import CountryGuide from "../models/countryGuide.js";
import User from "../models/user.js";
import { countryGuideCreateSchema } from "../validators/countryGuideValidators.js";
import { escapeRegex } from "../utils/escapeRegex.js";

// Run with: npm run import:country-guides
// Reads src/seed/guides/country-guides.json (Germany, UK, USA, Canada, Australia, Japan,
// Malaysia) and adds each one as a DRAFT. An admin checks it against its sources in
// Admin -> Country guides, sets the "checked on" date and publishes it.
// Safe to run again: a country that already has a guide is skipped, so it never overwrites
// anything an admin has edited.
const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const guides = JSON.parse(await readFile(new URL("./guides/country-guides.json", import.meta.url), "utf8"));
    const admin = await User.findOne({ role: "admin" }).select("_id"); // recorded as the editor
    let created = 0, skipped = 0, failed = 0;

    for (const item of guides) {
      const parsed = countryGuideCreateSchema.safeParse(item); // the same checks as the admin page
      if (!parsed.success) {
        console.log(`INVALID  ${item.country}: ${parsed.error.issues[0].message}`);
        failed++;
        continue;
      }
      const exists = await CountryGuide.exists({ country: { $regex: `^${escapeRegex(parsed.data.country)}$`, $options: "i" } });
      if (exists) {
        console.log(`SKIPPED  ${parsed.data.country} (already has a guide)`);
        skipped++;
        continue;
      }
      await CountryGuide.create({ ...parsed.data, isPublished: false, checkedAt: null, updatedBy: admin?._id });
      console.log(`ADDED    ${parsed.data.country} (draft)`);
      created++;
    }
    console.log(`\nDone: ${created} added as drafts, ${skipped} skipped, ${failed} invalid.`);
  } catch (error) {
    console.error("Import failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

run();
