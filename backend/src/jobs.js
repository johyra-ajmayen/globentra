import "dotenv/config"; // loads backend/.env locally; on Render the settings come from its Environment
import mongoose from "mongoose";
import connectDB from "./config/db.js";
import validateEnv from "./config/env.js";
import { describeJobResult, hadFailure, runScheduledJobs } from "./jobs/scheduledJobs.js";

// `npm run jobs`: runs the scheduled jobs ONCE and exits (see jobs/scheduledJobs.js).
// Made for a cron job, e.g. a Render cron job with the same settings as the web service.
// Exit code 1 when a job failed, so the cron service shows the run as failed.
try {
  validateEnv();
} catch (error) {
  console.error("Configuration error:", error.message);
  process.exit(1);
}

await connectDB();
let failed = true;
try {
  const result = await runScheduledJobs();
  console.log(describeJobResult(result));
  failed = hadFailure(result);
} catch (error) {
  console.error("Scheduled jobs failed:", error.message);
} finally {
  await mongoose.disconnect();
}
process.exit(failed ? 1 : 0);
