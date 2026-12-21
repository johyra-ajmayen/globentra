// Checks that the important settings exist before the server starts.
// Only variable NAMES are printed — never their values.
const REQUIRED_ENV_VARS = [
  "MONGODB_URI",
  "JWT_SECRET",
  "JWT_EXPIRES_IN",
  "CLIENT_URL",
];

// In production a short JWT secret could be guessed, which would let anyone forge logins.
const MIN_PRODUCTION_SECRET_LENGTH = 32;

export function validateEnv() {
  const missing = REQUIRED_ENV_VARS.filter((name) => {
    const value = process.env[name];
    return !value || !String(value).trim();
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}. ` +
        "Add them to backend/.env before starting the server."
    );
  }

  // Payments (Module 28): a real gateway needs its keys and our public address for its callbacks.
  const payments = process.env.PAYMENT_PROVIDER || "sandbox";
  if (!["sandbox", "sslcommerz"].includes(payments)) {
    throw new Error(`PAYMENT_PROVIDER must be "sandbox" or "sslcommerz" (it is "${payments}").`);
  }
  // Simulated payments must never go live by accident: in production they need an explicit
  // ALLOW_SANDBOX_PAYMENTS=true (an online demo), the same idea as ALLOW_DEV_INBOX.
  if (payments === "sandbox" && process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_PAYMENTS !== "true") {
    throw new Error(
      "PAYMENT_PROVIDER=sandbox (simulated payments) is not allowed in production. " +
        "Set PAYMENT_PROVIDER=sslcommerz for real payments, or ALLOW_SANDBOX_PAYMENTS=true for an online demo."
    );
  }
  if (payments === "sslcommerz") {
    const missingGateway = ["SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD", "PUBLIC_API_URL"]
      .filter((name) => !String(process.env[name] || "").trim());
    if (missingGateway.length) {
      throw new Error(`PAYMENT_PROVIDER=sslcommerz needs: ${missingGateway.join(", ")}.`);
    }
    if (!/^https?:\/\//.test(process.env.PUBLIC_API_URL) || (process.env.NODE_ENV === "production" && !/^https:\/\//.test(process.env.PUBLIC_API_URL))) {
      throw new Error("PUBLIC_API_URL must be this backend's public address (https:// in production), e.g. https://globentra-api.onrender.com");
    }
  }

  // AI guide: Claude needs the Anthropic key; Gemini the Google AI Studio key; ChatGPT the OpenAI key.
  // (An admin can switch the AI later in Admin -> AI assistant; AI_PROVIDER is the starting choice.)
  const ai = process.env.AI_PROVIDER || "mock";
  if (!["mock", "claude", "gemini", "openai"].includes(ai)) {
    throw new Error(`AI_PROVIDER must be "mock", "gemini", "claude" or "openai" (it is "${ai}").`);
  }
  if (ai === "openai" && !String(process.env.OPENAI_API_KEY || "").trim()) {
    throw new Error("AI_PROVIDER=openai needs: OPENAI_API_KEY.");
  }
  if (process.env.OPENAI_MODEL && !/^[a-z0-9][a-z0-9.:_-]*$/i.test(process.env.OPENAI_MODEL)) {
    throw new Error('OPENAI_MODEL must be an OpenAI model id, e.g. "gpt-5.4-mini".');
  }
  if (ai === "claude" && !String(process.env.ANTHROPIC_API_KEY || "").trim()) {
    throw new Error("AI_PROVIDER=claude needs: ANTHROPIC_API_KEY.");
  }
  if (ai === "gemini" && !String(process.env.GEMINI_API_KEY || "").trim()) {
    throw new Error("AI_PROVIDER=gemini needs: GEMINI_API_KEY (free from Google AI Studio).");
  }
  if (process.env.GEMINI_MODEL && !/^gemini-[a-z0-9.-]+$/.test(process.env.GEMINI_MODEL)) {
    throw new Error('GEMINI_MODEL must be a Gemini model id, e.g. "gemini-3.5-flash-lite".');
  }
  if (process.env.AI_EFFORT && !["low", "medium", "high"].includes(process.env.AI_EFFORT)) {
    throw new Error('AI_EFFORT must be "low", "medium" or "high".');
  }

  // Email: "gmail" needs the three values from "npm run gmail:token" and the Gmail address.
  // "brevo"/"mailjet" are no longer supported: the server starts in test mode and says so
  // (see describeModes), so an old setting in Render cannot take the site down.
  const email = String(process.env.EMAIL_PROVIDER || "mock").trim().toLowerCase();
  if (!["mock", "gmail", "brevo", "mailjet"].includes(email)) {
    throw new Error(`EMAIL_PROVIDER must be "mock" or "gmail" (it is "${email}").`);
  }
  if (email === "gmail") {
    const missingEmail = ["GMAIL_CLIENT_ID", "GMAIL_CLIENT_SECRET", "GMAIL_REFRESH_TOKEN", "EMAIL_FROM"].filter((name) => !String(process.env[name] || "").trim());
    if (missingEmail.length) throw new Error(`EMAIL_PROVIDER=gmail needs: ${missingEmail.join(", ")}. See docs/DEPLOYMENT.md step 9.`);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.EMAIL_FROM.trim())) {
      throw new Error("EMAIL_FROM must be the Gmail address that sends the emails, e.g. globentra.team@gmail.com");
    }
  }

  // File storage (Phase 0): "local" folders, "s3" = S3-compatible object storage (e.g. Cloudflare R2),
  // or "mongodb" = inside the app's own database (GridFS).
  const storage = (process.env.STORAGE_DRIVER || "local").toLowerCase();
  if (!["local", "s3", "mongodb"].includes(storage)) {
    throw new Error(`STORAGE_DRIVER must be "local", "s3" or "mongodb" (it is "${storage}").`);
  }
  if (storage === "s3") {
    const missingStorage = ["S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"].filter((name) => !String(process.env[name] || "").trim());
    if (missingStorage.length) throw new Error(`STORAGE_DRIVER=s3 needs: ${missingStorage.join(", ")}.`);
    if (process.env.S3_ENDPOINT && !/^https:\/\//.test(process.env.S3_ENDPOINT) && process.env.NODE_ENV === "production") {
      throw new Error("S3_ENDPOINT must start with https:// in production, e.g. https://<account-id>.r2.cloudflarestorage.com");
    }
  }

  // The scheduler's key for POST /api/jobs/run (optional). Long, so it cannot be guessed.
  if (process.env.JOBS_SECRET && String(process.env.JOBS_SECRET).trim().length < 32) {
    throw new Error("JOBS_SECRET must be at least 32 characters (or leave it out to turn off POST /api/jobs/run).");
  }

  if (process.env.NODE_ENV === "production" && process.env.JWT_SECRET.length < MIN_PRODUCTION_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET is too short for production (at least ${MIN_PRODUCTION_SECRET_LENGTH} characters). ` +
        "Generate one with: node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\""
    );
  }
}

// The website address(es) allowed to call this API (CORS). CLIENT_URL may list several,
// separated by commas, e.g. "https://globentra.vercel.app,https://www.globentra.com".
// Trailing slashes are removed, because browsers send origins without them.
export function clientOrigins() {
  return (process.env.CLIENT_URL || "")
    .split(",")
    .map((url) => url.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

// The main website address (the first one), used for links in emails.
export const primaryClientUrl = () => clientOrigins()[0] || "http://localhost:5173";

// A one-line summary of the demo/real modes, printed at start-up so nobody forgets that
// payments, AI or email are still simulated. No secret values are printed.
export function describeModes() {
  const payments = process.env.PAYMENT_PROVIDER || "sandbox";
  const ai = process.env.AI_PROVIDER || "mock";
  const configuredEmail = String(process.env.EMAIL_PROVIDER || "mock").trim().toLowerCase();
  const retiredEmail = ["brevo", "mailjet"].includes(configuredEmail);
  const email = retiredEmail ? "mock" : configuredEmail;
  const env = process.env.NODE_ENV || "development";
  const testStore = payments === "sslcommerz" && process.env.SSLCOMMERZ_LIVE !== "true";
  const simulated = [
    payments === "sandbox" && "payments",
    testStore && "payments (SSLCommerz TEST store, no real money)",
    ai === "mock" && "AI guide",
    email === "mock" && "email",
  ].filter(Boolean);

  const paymentLabel = payments === "sslcommerz" ? `sslcommerz (${testStore ? "test store" : "LIVE store"})` : payments;
  const aiLabel = ai === "gemini" ? `gemini (${process.env.GEMINI_MODEL || "gemini-3.5-flash-lite"})` : ai === "openai" ? `openai (${process.env.OPENAI_MODEL || "gpt-5.4-mini"})` : ai;
  const storage = (process.env.STORAGE_DRIVER || "local").toLowerCase();
  const lines = [`Environment: ${env} | Payments: ${paymentLabel} | AI guide: ${aiLabel} | Email: ${email} | Files: ${{ s3: "object storage (s3)", mongodb: "database (mongodb)" }[storage] || "local disk"}`];
  if (retiredEmail) {
    lines.push(`WARNING: EMAIL_PROVIDER=${configuredEmail} is no longer supported, so no emails are sent. Set EMAIL_PROVIDER=gmail (see docs/DEPLOYMENT.md step 9).`);
  }
  if (env === "production" && simulated.length) {
    lines.push(`WARNING: ${simulated.join(", ")} still run in test/demo mode in production.`);
  }
  if (env === "production" && payments === "sandbox" && process.env.ALLOW_SANDBOX_PAYMENTS === "true") {
    lines.push("WARNING: ALLOW_SANDBOX_PAYMENTS=true: checkout is GLOBENTRA's own payment page; no money moves and no payment provider is contacted.");
  }
  if (env === "production" && email === "mock" && process.env.ALLOW_DEV_INBOX === "1") {
    lines.push("WARNING: ALLOW_DEV_INBOX=1: admins can read password-reset links in Admin -> Email (demo use only).");
  }
  if (env === "production" && storage === "local" && !process.env.UPLOADS_DIR) {
    lines.push("WARNING: uploaded files are kept on this server's own disk. On hosts without a persistent disk (e.g. Render's free plan) they are DELETED on every redeploy. Set STORAGE_DRIVER=mongodb or s3 (see docs/DEPLOYMENT.md).");
  }
  return lines;
}

export default validateEnv;
