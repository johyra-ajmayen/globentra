import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import mongoose from "mongoose";
import Opportunity from "../models/opportunity.js";
import Category from "../models/category.js";
import User from "../models/user.js";
import { opportunityCreateSchema } from "../validators/opportunityValidators.js";
import { applyDeadlineInput, timeZoneForCountry } from "../utils/timeZones.js";

// Run with: npm run import:opportunities
// It reads EVERY .json file inside src/seed/data/, or only the files named:
//   npm run import:opportunities -- opportunities-batch5-more-kinds.json
// Safe to run again: records that already exist (same official link) are skipped,
// so it never overwrites anything an admin has edited.
const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    // Find every .json file in the data folder and combine their records
    const folder = new URL("./data/", import.meta.url);
    const only = process.argv.slice(2);
    const files = (await readdir(folder))
      .filter((name) => name.endsWith(".json") && (!only.length || only.includes(name)))
      .sort();
    if (only.length && files.length !== only.length) throw new Error(`File not found in src/seed/data/: ${only.filter((n) => !files.includes(n)).join(", ")}`);
    const items = [];
    for (const file of files) {
      const parsed = JSON.parse(await readFile(new URL(file, folder), "utf8"));
      console.log(`Read ${parsed.length} records from ${file}`);
      items.push(...parsed);
    }

    const admin = await User.findOne({ role: "admin" }); // recorded as the creator
    let created = 0, skipped = 0, failed = 0;

    for (const item of items) {
      // The SAME validation the admin API uses
      const parsed = opportunityCreateSchema.safeParse(item);
      if (!parsed.success) {
        console.log(`INVALID  ${item.title}: ${parsed.error.issues[0].message}`);
        failed++;
        continue;
      }
      // A date-only deadline closes at 23:59 in the country's time zone (task 11), like in the admin form.
      const data = applyDeadlineInput(parsed.data, null, timeZoneForCountry(parsed.data.country));
      data.deadlineTimeZone ||= timeZoneForCountry(data.country);

      // Every category slug must exist
      const slugs = data.categories ?? [];
      if ((await Category.countDocuments({ slug: { $in: slugs } })) !== new Set(slugs).size) {
        console.log(`INVALID  ${item.title}: a category does not exist (run npm run seed:categories)`);
        failed++;
        continue;
      }

      // Same official link = same record
      if (await Opportunity.findOne({ officialLink: data.officialLink })) {
        console.log(`SKIPPED  ${data.title} (already exists)`);
        skipped++;
        continue;
      }

      // Everything is imported as a DRAFT and NOT verified.
      // A person must check the official page and then publish and verify it.
      await Opportunity.create({
        ...data,
        status: "draft",
        verified: false,
        lastVerifiedAt: null,
        createdBy: admin?._id,
      });
      console.log(`CREATED  ${data.title}`);
      created++;
    }

    console.log(`\nDone: ${created} created, ${skipped} skipped, ${failed} invalid.`);
  } catch (error) {
    console.error("Import failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

run();