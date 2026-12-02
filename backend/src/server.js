import "dotenv/config"; // loads the values from .env into process.env (must stay the first import)
import connectDB from "./config/db.js";
import validateEnv, { describeModes } from "./config/env.js";
import app from "./app.js"; // the Express app: middleware, routes and error handlers
import { cleanupOrphanPrivateUploads } from "./utils/fileUsage.js";
import { sendDeadlineReminders } from "./utils/notify.js";

// Stop early with a clear message if the server is missing important settings.
try {
  validateEnv();
} catch (error) {
  console.error("Configuration error:", error.message);
  process.exit(1);
}

// Say clearly which parts are simulated (sandbox payments, mock AI, mock email).
for (const line of describeModes()) (line.startsWith("WARNING") ? console.warn : console.log)(line);

// Log unexpected async errors instead of failing silently.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason instanceof Error ? reason.message : reason);
});

const PORT = process.env.PORT || 5000;

// Connect to the database first, then start listening
connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));

  // Hourly housekeeping (runs once now, then every hour; ".unref()" lets the process exit normally):
  // - remove private uploads never attached to a request (older than a day)
  // - remind students about application deadlines 7 days / 1 day away (each reminder only once)
  const runCleanup = () => {
    cleanupOrphanPrivateUploads()
      .then((removed) => removed > 0 && console.log(`Removed ${removed} unused private upload(s)`))
      .catch((error) => console.error("Private upload cleanup failed:", error.message));
    sendDeadlineReminders()
      .then((sent) => sent > 0 && console.log(`Sent ${sent} deadline reminder(s)`))
      .catch((error) => console.error("Deadline reminders failed:", error.message));
  };
  runCleanup();
  setInterval(runCleanup, 60 * 60 * 1000).unref();
});
