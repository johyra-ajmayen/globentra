import mongoose from "mongoose";
import Application, { APPLICATION_STATUSES, MAX_CHECKLIST_ITEMS } from "../models/application.js";
import Opportunity from "../models/opportunity.js";
import { applicationCreateSchema, applicationUpdateSchema } from "../validators/applicationValidators.js";
import { stripUndefined, text } from "../utils/requestHelpers.js";
import { BANGLADESH_TIME_ZONE, applyDeadlineInput, timeZoneForCountry } from "../utils/timeZones.js";

// The time zone a student's own deadline is read in when they choose none: the country's if it
// has a known zone, otherwise Bangladesh time (where most students are).
const studentFallbackZone = (country) => {
  const zone = timeZoneForCountry(country);
  return zone === "UTC" ? BANGLADESH_TIME_ZONE : zone;
};

// Every handler here works ONLY on the logged-in user's own applications:
// each query includes { user: req.user._id }, so ids of other people's records lead to "not found".

const firstIssue = (result) => result.error.issues[0].message;

// Marking an application "submitted" without a date stamps today's date.
const stampSubmitted = (data, existing = null) => {
  if (data.status === "submitted" && data.submittedAt === undefined && !existing?.submittedAt) {
    data.submittedAt = new Date();
  }
  return data;
};

// GET /api/applications?status=&opportunity=
export const listMyApplications = async (req, res) => {
  try {
    const filter = { user: req.user._id };
    const status = text(req.query.status);
    const opportunity = text(req.query.opportunity);
    if (APPLICATION_STATUSES.includes(status)) filter.status = status;
    if (opportunity) {
      if (!mongoose.isValidObjectId(opportunity)) return res.status(400).json({ message: "Invalid opportunity id" });
      filter.opportunity = opportunity;
    }

    const [applications, statusCounts] = await Promise.all([
      Application.find(filter).sort({ updatedAt: -1 }).limit(200),
      Application.aggregate([{ $match: { user: req.user._id } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    ]);

    const counts = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0]));
    for (const row of statusCounts) counts[row._id] = row.count;

    res.json({ applications, counts, total: Object.values(counts).reduce((sum, n) => sum + n, 0) });
  } catch (error) {
    console.error("List applications error:", error.message);
    res.status(500).json({ message: "Could not load your applications" });
  }
};

// POST /api/applications
// Body: { opportunityId } to track a GLOBENTRA opportunity, or { title, ... } for a custom entry.
export const createApplication = async (req, res) => {
  try {
    const result = applicationCreateSchema.safeParse(req.body ?? {});
    if (!result.success) return res.status(400).json({ message: firstIssue(result) });
    const { opportunityId, ...fields } = stripUndefined(result.data);

    let fromOpportunity = {};
    if (opportunityId) {
      // Only published opportunities can be tracked (drafts are invisible to applicants).
      const opp = await Opportunity.findOne({ _id: opportunityId, status: "published" })
        .select("title organization country officialLink deadline deadlineTimeZone requiredDocuments")
        .lean();
      if (!opp) return res.status(404).json({ message: "Opportunity not found" });

      const existing = await Application.findOne({ user: req.user._id, opportunity: opp._id }).select("_id");
      if (existing) {
        return res.status(409).json({ message: "You are already tracking this application", applicationId: existing._id });
      }

      // Copy the useful details, so the student starts with a ready checklist of required documents.
      fromOpportunity = {
        opportunity: opp._id,
        title: opp.title,
        organization: opp.organization || "",
        country: opp.country || "",
        link: opp.officialLink || "",
        deadline: opp.deadline || null,
        deadlineTimeZone: opp.deadlineTimeZone || timeZoneForCountry(opp.country),
        checklist: (opp.requiredDocuments || [])
          .filter(Boolean)
          .slice(0, MAX_CHECKLIST_ITEMS)
          .map((label) => ({ label: label.slice(0, 150), done: false })),
      };
    }

    // Anything the student typed wins over the copied values.
    // Deadline fields the student typed (date, time, zone) become the exact moment (task 11).
    const typed = applyDeadlineInput(fields, null, fromOpportunity.deadlineTimeZone || studentFallbackZone(fields.country));
    const application = await Application.create({
      ...fromOpportunity,
      ...stampSubmitted(typed),
      user: req.user._id, // always the logged-in user, never taken from the body
    });
    res.status(201).json({ application });
  } catch (error) {
    // Two clicks at the same moment can both pass the check above; the unique index stops the second.
    if (error.code === 11000) {
      return res.status(409).json({ message: "You are already tracking this application" });
    }
    console.error("Create application error:", error.message);
    res.status(500).json({ message: "Could not save the application" });
  }
};

// GET /api/applications/:id
export const getMyApplication = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid application id" });
    const application = await Application.findOne({ _id: req.params.id, user: req.user._id });
    if (!application) return res.status(404).json({ message: "Application not found" });
    res.json({ application });
  } catch (error) {
    console.error("Get application error:", error.message);
    res.status(500).json({ message: "Could not load the application" });
  }
};

// PATCH /api/applications/:id  (send only what changed)
export const updateMyApplication = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid application id" });
    const result = applicationUpdateSchema.safeParse(req.body ?? {});
    if (!result.success) return res.status(400).json({ message: firstIssue(result) });

    const data = stripUndefined(result.data);
    if (Object.keys(data).length === 0) return res.status(400).json({ message: "Nothing to update" });

    const existing = await Application.findOne({ _id: req.params.id, user: req.user._id });
    if (!existing) return res.status(404).json({ message: "Application not found" });

    const zone = studentFallbackZone(data.country ?? existing.country);
    existing.set(stampSubmitted(applyDeadlineInput(data, existing, zone), existing));
    await existing.save();
    res.json({ application: existing });
  } catch (error) {
    console.error("Update application error:", error.message);
    res.status(500).json({ message: "Could not update the application" });
  }
};

// DELETE /api/applications/:id
export const deleteMyApplication = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid application id" });
    const deleted = await Application.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!deleted) return res.status(404).json({ message: "Application not found" });
    res.json({ message: "Application removed" });
  } catch (error) {
    console.error("Delete application error:", error.message);
    res.status(500).json({ message: "Could not remove the application" });
  }
};
