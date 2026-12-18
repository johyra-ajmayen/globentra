import JobRun from "../models/jobRun.js";
import { cleanupOrphanPrivateUploads } from "../utils/fileUsage.js";
import { sendDeadlineReminders } from "../utils/notify.js";
import { sendConsultationReminders } from "../utils/consultationNotices.js";
import { runDailyCheck } from "../utils/dailyCheck.js";
import { sendEnquiryReminders } from "../utils/enquiryReminders.js";

// ============================================================================
// The scheduled jobs (Phase 0), in ONE place. They are started by:
//  - `npm run jobs` (src/jobs.js): a standalone run, e.g. a Render cron job (paid plans), and
//  - POST /api/jobs/run with JOBS_SECRET: for a free scheduler (GitHub Actions, every 6 hours),
//    which also wakes a sleeping free Render server, and
//  - the web server's own hourly timer, while it is awake (RUN_JOBS_IN_SERVER=off turns it off).
// All of them are safe to run often and at the same time:
//  - unused private uploads are removed only when older than a day;
//  - each deadline reminder is sent only once (dedupe keys), and the reminder windows overlap
//    enough that a run at least every 48 hours never skips a last-48-hours deadline reminder;
//  - the daily check runs at most once every 23 hours (JobRun claim), however often this is called.
// ============================================================================

const JOB = "scheduled-jobs";

// Runs every job; one failing job does not stop the others. Returns what happened (counts only).
export async function runScheduledJobs(now = new Date()) {
  const result = { startedAt: now.toISOString() };
  const step = async (name, fn) => {
    try {
      result[name] = await fn();
    } catch (error) {
      result[name] = { error: error.message };
      console.error(`Scheduled job "${name}" failed:`, error.message);
    }
  };
  await step("unusedUploadsRemoved", () => cleanupOrphanPrivateUploads());
  await step("remindersSent", () => sendDeadlineReminders(now));
  await step("consultationReminders", () => sendConsultationReminders(now));
  await step("enquiryReminders", () => sendEnquiryReminders(now));
  // null = it already ran in the last 23 hours (nothing to do)
  await step("dailyCheck", () => runDailyCheck(now));

  // Remembered, so admins (and the logs) can see when the jobs last ran.
  await JobRun.updateOne({ name: JOB }, { $set: { lastRunAt: now, lastResult: result } }, { upsert: true }).catch(() => {});
  return result;
}

// One line for the logs.
export function describeJobResult(r) {
  const daily = r.dailyCheck === null
    ? "daily check already done in the last 23 hours"
    : r.dailyCheck?.error
      ? "daily check FAILED"
      : `daily check: ${r.dailyCheck.checked} link(s) checked, ${r.dailyCheck.newlyBroken} newly broken, ${r.dailyCheck.archived} archived`;
  const count = (v) => (v?.error ? "FAILED" : v);
  return `Scheduled jobs: ${count(r.remindersSent)} reminder(s) sent, ${count(r.unusedUploadsRemoved)} unused upload(s) removed, ${daily}` +
    (r.consultationReminders !== undefined ? `, ${count(r.consultationReminders)} consultation reminder(s)` : "") +
    (r.enquiryReminders !== undefined ? `, ${count(r.enquiryReminders)} enquiry reminder(s)` : "");
}

export const hadFailure = (r) => Object.values(r).some((v) => v && typeof v === "object" && "error" in v);
