import "dotenv/config"; // loads the values from .env into process.env
import express from "express";
import cors from "cors";
import helmet from "helmet";
import connectDB from "./config/db.js";
import validateEnv from "./config/env.js";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import opportunityRoutes from "./routes/opportunityRoutes.js";
import savedRoutes from "./routes/savedRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import homepageRoutes from "./routes/homepageRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import guidanceRoutes from "./routes/guidanceRoutes.js";
import documentRequestRoutes from "./routes/documentRequestRoutes.js";
import { uploadsDir } from "./middleware/uploadMiddleware.js";
import { cleanupOrphanPrivateUploads } from "./utils/fileUsage.js";

// Stop early with a clear message if the server is missing important settings.
try {
  validateEnv();
} catch (error) {
  console.error("Configuration error:", error.message);
  process.exit(1);
}

const app = express();

// When the API runs behind a reverse proxy (Render, Railway, Nginx...), Express must
// trust the proxy's headers to read the real visitor IP (needed by rate limiting).
// Off by default; enable with TRUST_PROXY=1 in the environment.
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);

// Security headers on every response.
// CSP is off because this API only returns JSON and uploaded files; the React app
// is served separately and sets its own policy. Uploaded files must stay loadable
// from the frontend origin, so cross-origin resource sharing is allowed for them.
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// Middleware: code that runs on every request before our routes
// "false" means no cross-origin requests are allowed if CLIENT_URL is missing.
// This fails closed instead of accidentally allowing every website.
app.use(cors({ origin: process.env.CLIENT_URL || false }));
app.use(express.json({ limit: "1mb" }));            // lets us read JSON sent by the frontend
app.use("/api/admin", adminRoutes);                // all routes in adminRoutes will be prefixed with /api/admin
app.use("/api/auth", authRoutes);                  // all routes in authRoutes will be prefixed with /api/auth
app.use("/api/opportunities", opportunityRoutes);  // all routes in opportunityRoutes will be prefixed with /api/opportunities
app.use("/api/saved", savedRoutes);                // all routes in savedRoutes will be prefixed with /api/saved
app.use("/api/categories", categoryRoutes);         // all routes in categoryRoutes will be prefixed with /api/categories
app.use("/api/homepage", homepageRoutes);            // public homepage content
app.use("/api/documents", documentRoutes);          // public document templates
app.use("/api/guidance", guidanceRoutes);           // public FAQs and guidance
app.use("/api/document-requests", documentRequestRoutes); // user document submission & review

// Serve PUBLIC uploaded files (images and document templates). Filenames are unique and
// never overwritten, so they can be cached by the browser for a long time.
// Applicants' private files live in a different folder that is NOT served here; they are
// only downloadable through GET /api/document-requests/:id/files/:kind (login checked).
app.use(
  "/uploads",
  express.static(uploadsDir, { dotfiles: "deny", maxAge: "30d", fallthrough: true })
);

// A simple test route to check the server is alive
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", app: "GLOBENTRA API" });
});

// Any address that matched no route gets a JSON answer, not Express's HTML page.
app.use((req, res) => {
  res.status(404).json({ message: "Not found" });
});

// Last stop for every error: malformed JSON, oversized bodies, and unexpected failures.
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON body" });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body is too large" });
  }
  console.error("Unhandled error:", error.message);
  res.status(500).json({ message: "Something went wrong. Please try again." });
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
