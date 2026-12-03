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
  const email = process.env.EMAIL_PROVIDER || "mock";
  const env = process.env.NODE_ENV || "development";
  const testStore = payments === "sslcommerz" && process.env.SSLCOMMERZ_LIVE !== "true";
  const simulated = [
    payments === "sandbox" && "payments",
    testStore && "payments (SSLCommerz TEST store, no real money)",
    ai === "mock" && "AI guide",
    email === "mock" && "email",
  ].filter(Boolean);

  const paymentLabel = payments === "sslcommerz" ? `sslcommerz (${testStore ? "test store" : "LIVE store"})` : payments;
  const lines = [`Environment: ${env} | Payments: ${paymentLabel} | AI guide: ${ai} | Email: ${email}`];
  if (env === "production" && simulated.length) {
    lines.push(`WARNING: ${simulated.join(", ")} still run in test/demo mode in production.`);
  }
  if (env === "production" && email === "mock" && process.env.ALLOW_DEV_INBOX === "1") {
    lines.push("WARNING: ALLOW_DEV_INBOX=1: admins can read password-reset links in Admin -> Dev inbox (demo use only).");
  }
  return lines;
}

export default validateEnv;
