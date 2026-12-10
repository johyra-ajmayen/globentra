// Runs the backend on your computer against the DEMO database (Phase 4), for showing GLOBENTRA
// with the fictional data from `npm run demo:seed`. Your .env is used as usual, except:
//   - the database is the demo one (never the live one),
//   - payments are simulated, emails go to the test inbox (Admin -> Email), nothing is sent,
//   - uploaded files are stored in the demo database,
//   - the automatic link checks are off (the demo links point to example.com).
// Start the frontend as usual in a second terminal: cd frontend && npm run dev
import "dotenv/config";
import { demoUri, databaseName } from "../utils/demoSeed.js";

const uri = demoUri(); // checked before anything else happens
Object.assign(process.env, {
  MONGODB_URI: uri,
  NODE_ENV: "development",
  PAYMENT_PROVIDER: "sandbox",
  EMAIL_PROVIDER: "mock",
  STORAGE_DRIVER: "mongodb",
  AUTO_LINK_CHECKS: "off",
});
console.log(`DEMO MODE: using the "${databaseName(uri)}" database. Payments are simulated and no emails are sent.`);
await import("../server.js");
