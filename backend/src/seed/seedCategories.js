import "dotenv/config";
import mongoose from "mongoose";
import { pathToFileURL } from "url";
import Category from "../models/category.js";

// The starting set. After seeding, admins can edit all of it from the dashboard.
export const CATEGORY_ITEMS = [
  // --- Kinds of opportunity (stored on each record) ---
  { slug: "scholarships", name: "Scholarships", kind: "category", icon: "graduation-cap", order: 1,
    description: "Funding awards for study, research or training abroad." },
  { slug: "fellowships-internships", name: "Fellowships and Internships", kind: "category", icon: "briefcase", order: 7,
    description: "Paid or supported placements for work, research and professional growth." },
  { slug: "exchange-programs", name: "Exchange Programs", kind: "category", icon: "repeat", order: 8,
    description: "Study periods abroad through partner universities and organizations." },
  { slug: "online-courses", name: "Online Courses and Certifications", kind: "category", icon: "laptop", order: 9,
    description: "Courses and certificates you can complete remotely." },
  { slug: "conferences-grants", name: "International Conferences and Grants", kind: "category", icon: "presentation", order: 10,
    description: "Conferences, travel grants and research funding." },
  { slug: "university-programs", name: "University Programs", kind: "category", icon: "landmark", order: 11,
    description: "Degree programmes and admissions offered by universities." },

  // --- Shortcuts that apply a filter ---
  { slug: "undergraduate-admissions", name: "Undergraduate Admissions", kind: "degree", filterValue: "bachelor", icon: "book-open", order: 2,
    description: "Opportunities at bachelor's level." },
  { slug: "masters-programs", name: "Master's Programs", kind: "degree", filterValue: "master", icon: "graduation-cap", order: 3,
    description: "Opportunities at master's level." },
  { slug: "phd-research", name: "PhD and Research Opportunities", kind: "degree", filterValue: "phd", icon: "microscope", order: 4,
    description: "Doctoral and research opportunities." },
  { slug: "fully-funded", name: "Fully Funded Programs", kind: "funding", filterValue: "fully-funded", icon: "award", order: 5,
    description: "Programmes whose costs are fully covered." },
  { slug: "partially-funded", name: "Partially Funded Programs", kind: "funding", filterValue: "partially-funded", icon: "coins", order: 6,
    description: "Programmes with partial funding." },
];

// Run with: npm run seed:categories
const items = CATEGORY_ITEMS;
const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    let created = 0;
    for (const item of items) {
      const { slug, ...rest } = item;
      // "upsert" = update if it exists, create if it does not.
      // $setOnInsert means: fill in these values ONLY when creating.
      // So running this script again never overwrites what an admin has edited, and never makes duplicates.
      const result = await Category.updateOne({ slug }, { $setOnInsert: rest }, { upsert: true });
      created += result.upsertedCount;
    }

    console.log(`Categories: ${created} created, ${items.length - created} already existed.`);
  } catch (error) {
    console.error("Seed failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

// Only when started from the command line (the demo seed imports the list without running this).
if (import.meta.url === pathToFileURL(process.argv[1]).href) run();