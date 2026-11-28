import "dotenv/config";
import mongoose from "mongoose";
import Opportunity from "../models/opportunity.js";
import SavedOpportunity from "../models/savedOpportunity.js";

// Finds every opportunity whose title contains "(test data)".
// By default it only LISTS them. Add --delete to really remove them.
const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const matches = await Opportunity.find({ title: /\(test data\)/i }).select("title status");
    if (matches.length === 0) {
      console.log("No test entries found.");
      return;
    }

    matches.forEach((m) => console.log(`- ${m.title}  [${m.status}]`));

    if (!process.argv.includes("--delete")) {
      console.log(`\n${matches.length} found. Nothing deleted. To delete them, run: npm run cleanup:test -- --delete`);
      return;
    }

    const ids = matches.map((m) => m._id);
    await SavedOpportunity.deleteMany({ opportunity: { $in: ids } }); // remove saved copies too
    const result = await Opportunity.deleteMany({ _id: { $in: ids } });
    console.log(`\nDeleted ${result.deletedCount} test entries.`);
  } catch (error) {
    console.error("Cleanup failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

run();