import mongoose from "mongoose";
import Application from "../models/application.js";
import SavedOpportunity from "../models/savedOpportunity.js";

// ============================================================================
// The signed-in student's OWN study data, for the AI guide (Phase 2, task 10).
// Both functions take the user id from the login session (req.user._id), never from the AI
// model or the chat text, and every query filters by that id. So the guide can only ever see
// the data of the student who is asking. They only read; nothing is changed.
// ============================================================================

const LIMIT = 10;
// The exact deadline moment as ISO text (task 11), or null.
const moment = (date) => (date ? new Date(date).toISOString() : null);
const time = (date) => (date ? new Date(date).getTime() : Infinity);
const validId = (userId) => userId && mongoose.isValidObjectId(String(userId));

// The applications this student tracks: nearest deadline first, then the ones without one.
export async function myApplications(userId) {
  if (!validId(userId)) return [];
  const list = await Application.find({ user: userId })
    .select("title organization country status deadline deadlineTimeZone checklist opportunity")
    .sort({ updatedAt: -1 })
    .limit(50)
    .lean();
  return list
    .sort((a, b) => time(a.deadline) - time(b.deadline))
    .slice(0, LIMIT)
    .map((a) => ({
      id: String(a._id),
      title: a.title,
      provider: a.organization || "",
      country: a.country || "",
      status: a.status,
      deadline: moment(a.deadline),
      deadlineTimeZone: a.deadlineTimeZone || "",
      done: (a.checklist || []).filter((item) => item.done).length,
      total: (a.checklist || []).length,
      // What is still missing, so the guide can say what to do next.
      missing: (a.checklist || []).filter((item) => !item.done).map((item) => item.label).slice(0, 8),
      opportunity: a.opportunity ? String(a.opportunity) : null,
    }));
}

// The published opportunities this student saved: nearest deadline first.
export async function mySaved(userId) {
  if (!validId(userId)) return [];
  const saved = await SavedOpportunity.find({ user: userId })
    .sort({ createdAt: -1 })
    .limit(100)
    .populate({ path: "opportunity", match: { status: "published" }, select: "title organization country deadline deadlineTimeZone fundingType" })
    .lean();
  return saved
    .filter((s) => s.opportunity)
    .map((s) => s.opportunity)
    .sort((a, b) => time(a.deadline) - time(b.deadline))
    .slice(0, LIMIT)
    .map((o) => ({
      id: String(o._id),
      title: o.title,
      provider: o.organization || "",
      country: o.country || "",
      funding: o.fundingType,
      deadline: moment(o.deadline),
      deadlineTimeZone: o.deadlineTimeZone || "",
      page: `/opportunities/${o._id}`,
    }));
}
