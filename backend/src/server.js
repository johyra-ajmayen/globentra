import "dotenv/config"; // loads the values from .env into process.env (must stay the first import)
import connectDB from "./config/db.js";
import validateEnv, { describeModes } from "./config/env.js";
import app from "./app.js"; // the Express app: middleware, routes and error handlers
import { cleanupOrphanPrivateUploads } from "./utils/fileUsage.js";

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

  // Remove private uploads that were never attached to a request (older than a day).
  // Runs once now and then every hour. ".unref()" lets the process exit normally.
  const runCleanup = () =>
    cleanupOrphanPrivateUploads()
      .then((removed) => removed > 0 && console.log(`Removed ${removed} unused private upload(s)`))
      .catch((error) => console.error("Private upload cleanup failed:", error.message));
  runCleanup();
  setInterval(runCleanup, 60 * 60 * 1000).unref();
});
