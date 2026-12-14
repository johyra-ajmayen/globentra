// Builds the Express app: middleware, routes and error handlers.
// It does NOT connect to the database or start listening. server.js does that.
// Keeping them apart lets the automated tests load the real app with a test database.
import express from "express";
import cors from "cors";
import helmet from "helmet";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import opportunityRoutes from "./routes/opportunityRoutes.js";
import savedRoutes from "./routes/savedRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import homepageRoutes from "./routes/homepageRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import guidanceRoutes from "./routes/guidanceRoutes.js";
import countryGuideRoutes from "./routes/countryGuideRoutes.js";
import documentRequestRoutes from "./routes/documentRequestRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import applicationRoutes from "./routes/applicationRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import pricingRoutes from "./routes/pricingRoutes.js";
import assistantRoutes from "./routes/assistantRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import accountRoutes from "./routes/accountRoutes.js";
import savedSearchRoutes from "./routes/savedSearchRoutes.js";
import consultationRoutes from "./routes/consultationRoutes.js";
import { plannerRouter, plansRouter } from "./routes/costPlannerRoutes.js";
import interviewRoutes from "./routes/interviewRoutes.js";
import supportRoutes from "./routes/supportRoutes.js";
import serviceRoutes from "./routes/serviceRoutes.js";
import { getSitemap } from "./controllers/sitemapController.js";
import paymentGatewayRoutes from "./routes/paymentGatewayRoutes.js";
import jobRoutes from "./routes/jobRoutes.js";
import siteRoutes from "./routes/siteRoutes.js";
import communityRoutes from "./routes/communityRoutes.js";
import { mimeForPath } from "./middleware/uploadMiddleware.js";
import { sendFile, uploadsDir, usesRemoteStorage, verifySignedToken } from "./utils/storage.js";
import { clientOrigins } from "./config/env.js";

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
// Only the website address(es) in CLIENT_URL may call the API (several can be comma-separated).
// "false" means no cross-origin requests are allowed if CLIENT_URL is missing.
// This fails closed instead of accidentally allowing every website.
const allowedOrigins = clientOrigins();
app.use(cors({ origin: allowedOrigins.length ? allowedOrigins : false }));
app.use(express.json({ limit: "1mb" }));            // lets us read JSON sent by the frontend
app.use("/api/admin", adminRoutes);                // all routes in adminRoutes will be prefixed with /api/admin
app.use("/api/auth", authRoutes);                  // all routes in authRoutes will be prefixed with /api/auth
app.use("/api/opportunities", opportunityRoutes);  // all routes in opportunityRoutes will be prefixed with /api/opportunities
app.use("/api/saved", savedRoutes);                // all routes in savedRoutes will be prefixed with /api/saved
app.use("/api/categories", categoryRoutes);         // all routes in categoryRoutes will be prefixed with /api/categories
app.use("/api/homepage", homepageRoutes);            // public homepage content
app.use("/api/documents", documentRoutes);          // public document templates
app.use("/api/guidance", guidanceRoutes);           // public FAQs and guidance
app.use("/api/country-guides", countryGuideRoutes); // public country guides (published only)
app.use("/api/document-requests", documentRequestRoutes); // user document submission & review
app.use("/api/dashboard", dashboardRoutes);        // the logged-in user's own dashboard
app.use("/api/community", communityRoutes);         // success stories and alumni Q&A (task 15)
app.use("/api/applications", applicationRoutes);   // the logged-in user's application tracker
app.use("/api/orders", orderRoutes);               // the logged-in user's orders + checkout
app.use("/api/pricing", pricingRoutes);            // public service prices
app.use("/api/assistant", assistantRoutes);        // AI guide (mock/demo mode by default)
app.use("/api/notifications", notificationRoutes); // the signed-in user's own notifications
app.use("/api/account", accountRoutes);            // download my data / delete my account
app.use("/api/saved-searches", savedSearchRoutes); // saved Explorer searches + new-match alerts
app.use("/api/consultations", consultationRoutes); // free video consultations: free times, book, cancel (Phase 5)
app.use("/api/cost-planner", plannerRouter); // public cost figures per country + exchange rates (Phase 5)
app.use("/api/cost-plans", plansRouter); // a student's saved cost plans (Phase 5)
app.use("/api/interview", interviewRoutes); // visa interview practice: questions, feedback, saved scores (Phase 5)
app.use("/api/support", supportRoutes); // support tickets: a student talks with the team on the site (Phase 5)
app.use("/api/services", serviceRoutes); // services: options, and asking for free help (Phase 6)
app.get("/api/sitemap.xml", getSitemap);           // public pages for search engines (Module 27)
app.use("/api/jobs", jobRoutes);                  // the free scheduler starts the scheduled jobs (JOBS_SECRET)
app.use("/api/payments", paymentGatewayRoutes);    // SSLCommerz calls these (Module 28)
app.use("/api", siteRoutes);                       // contact details + Contact page form (Module 31)

// A short-lived signed download link (local and MongoDB storage; with S3 the bucket serves its own
// signed links). The link itself is the permission: it was made after the owner/admin check,
// names one file, and stops working after a few minutes.
app.get("/api/files/signed/:token", async (req, res) => {
  const link = verifySignedToken(req.params.token);
  if (!link) return res.status(403).json({ message: "This download link has expired. Please download the file again." });
  try {
    const sent = await sendFile(res, link.key, {
      fileName: link.fileName,
      contentType: link.contentType || mimeForPath(link.key),
      cacheControl: "private, no-store",
    });
    if (!sent) res.status(404).json({ message: "File not found" });
  } catch (error) {
    console.error("Signed download failed:", error.message);
    if (!res.headersSent) res.status(500).json({ message: "Could not download the file" });
  }
});

// Serve PUBLIC uploaded files (images and document templates). Filenames are unique and
// never overwritten, so they can be cached by the browser for a long time.
// Applicants' private files live in a separate private area that is NOT served here.
// Local storage: straight from the folder. Object storage (S3/R2) or the database (MongoDB):
// this server reads the file and passes it on, so the store never has to be made public.
if (usesRemoteStorage()) {
  app.get("/uploads/:name", async (req, res) => {
    const name = req.params.name;
    if (!/^[\w.-]+$/.test(name) || name.startsWith(".")) return res.status(404).json({ message: "Not found" });
    try {
      const sent = await sendFile(res, `uploads/${name}`, { contentType: mimeForPath(name), cacheControl: "public, max-age=2592000, immutable" });
      if (!sent) res.status(404).json({ message: "Not found" });
    } catch (error) {
      console.error("Public file failed:", error.message);
      if (!res.headersSent) res.status(500).json({ message: "Could not load the file" });
    }
  });
} else {
  app.use(
    "/uploads",
    express.static(uploadsDir, { dotfiles: "deny", maxAge: "30d", fallthrough: true })
  );
}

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

export default app;
