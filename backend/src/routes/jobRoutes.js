import crypto from "crypto";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { describeJobResult, runScheduledJobs } from "../jobs/scheduledJobs.js";

// POST /api/jobs/run   Authorization: Bearer <JOBS_SECRET>
// Lets a FREE outside scheduler (the GitHub Actions workflow .github/workflows/scheduled-jobs.yml)
// start the scheduled jobs. On Render's free plan the server sleeps when nobody visits, so its
// own timer stops; this call wakes it and runs the jobs. Without JOBS_SECRET the address does not
// exist (404). The answer has counts only, never personal data.
const router = express.Router();

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false, message: { message: "Too many requests" } });

// Compares in constant time, so the secret cannot be guessed from response times.
function secretMatches(given, expected) {
  const a = crypto.createHash("sha256").update(String(given)).digest();
  const b = crypto.createHash("sha256").update(String(expected)).digest();
  return crypto.timingSafeEqual(a, b);
}

router.post("/run", limiter, async (req, res) => {
  const expected = String(process.env.JOBS_SECRET || "").trim();
  if (!expected) return res.status(404).json({ message: "Not found" });
  const header = req.headers.authorization || "";
  const given = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!given || !secretMatches(given, expected)) return res.status(401).json({ message: "Not allowed" });

  const result = await runScheduledJobs();
  console.log(`${describeJobResult(result)} (started by the scheduler)`);
  res.json({ ok: true, result });
});

export default router;
