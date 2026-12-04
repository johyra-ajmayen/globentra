import AuditLog from "../models/auditLog.js";

// Fields whose VALUES must never be written to the log (only the fact that they changed).
const NEVER_LOG_VALUES = /password|token|secret|hash/i;

// Records one admin action. It must NEVER break the action itself, so errors are only logged.
//
// req:  the request (gives the signed-in admin)
// entry: { action, targetType, targetId, summary, details }
export async function audit(req, { action, targetType, targetId = "", summary, details = {} }) {
  try {
    await AuditLog.create({
      actor: req.user._id,
      actorName: req.user.fullName || "",
      actorEmail: req.user.email || "",
      action,
      targetType,
      targetId: targetId ? String(targetId) : "",
      summary: String(summary).slice(0, 300),
      details: cleanDetails(details),
    });
  } catch (error) {
    console.error("Audit log error:", error.message);
  }
}

// Records an action GLOBENTRA did by itself (no admin), e.g. archiving an expired listing.
export async function auditSystem({ action, targetType, targetId = "", summary, details = {} }) {
  try {
    await AuditLog.create({
      actor: null,
      actorName: "Automatic daily check",
      action,
      targetType,
      targetId: targetId ? String(targetId) : "",
      summary: String(summary).slice(0, 300),
      details: cleanDetails(details),
    });
  } catch (error) {
    console.error("Audit log error:", error.message);
  }
}

// The NAMES of the fields an update sent (never their values), for "changed: title, deadline".
export const changedFields = (data) => Object.keys(data || {}).filter((key) => !NEVER_LOG_VALUES.test(key)).sort();

// Keeps details small and safe: drops anything that looks secret, shortens long text.
function cleanDetails(details) {
  const safe = {};
  for (const [key, value] of Object.entries(details || {})) {
    if (NEVER_LOG_VALUES.test(key) || value === undefined) continue;
    safe[key] = typeof value === "string" ? value.slice(0, 200) : value;
  }
  return safe;
}
