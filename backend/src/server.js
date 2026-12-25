import "dotenv/config"; // loads the values from .env into process.env (must stay the first import)
import connectDB from "./config/db.js";
import validateEnv, { describeModes } from "./config/env.js";
import app from "./app.js"; // the Express app: middleware, routes and error handlers
import { describeJobResult, runScheduledJobs } from "./jobs/scheduledJobs.js";
import { restoreStarterTemplateFiles } from "./utils/starterTemplateFiles.js";

// Stop early with a clear message if the server is missing important settings.
try {
  validateEnv();
} catch (error) {
  console.error("Configuration error:", error.message);
  process.exit(1);
}

// Say clearly which parts are simulated (SSLCommerz test store, mock AI, mock email).
for (const line of describeModes()) (line.startsWith("WARNING") ? console.warn : console.log)(line);

// Log unexpected async errors instead of failing silently.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason instanceof Error ? reason.message : reason);
});

const PORT = process.env.PORT || 5000;

// Connect to the database first, then start listening
connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

  // Free hosting wipes the disk on every deploy: write back any missing starter template file.
  restoreStarterTemplateFiles()
    .then((count) => { if (count) console.log(`Starter templates: ${count} missing files rebuilt`); })
    .catch((error) => console.error("Starter templates could not be rebuilt:", error.message));

  // The scheduled jobs (jobs/scheduledJobs.js) also run here every hour while the server is awake.
  // On free hosting the server sleeps when nobody visits, so a scheduler starts them too
  // (npm run jobs, or POST /api/jobs/run). RUN_JOBS_IN_SERVER=off leaves them to the scheduler.
  if (process.env.RUN_JOBS_IN_SERVER !== "off") {
    const runJobs = () =>
      runScheduledJobs()
        .then((result) => console.log(describeJobResult(result)))
        .catch((error) => console.error("Scheduled jobs failed:", error.message));
    runJobs();
    setInterval(runJobs, 60 * 60 * 1000).unref(); // ".unref()" lets the process exit normally
  }
});
