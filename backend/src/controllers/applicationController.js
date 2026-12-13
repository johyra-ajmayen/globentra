import mongoose from "mongoose";
import Application, { APPLICATION_STATUSES, MAX_CHECKLIST_ITEMS } from "../models/application.js";
import Opportunity from "../models/opportunity.js";
import { applicationCreateSchema, applicationUpdateSchema } from "../validators/applicationValidators.js";
import { stripUndefined, text } from "../utils/requestHelpers.js";
import { BANGLADESH_TIME_ZONE, applyDeadlineInput, timeZoneForCountry } from "../utils/timeZones.js";
import CountryGuide from "../models/countryGuide.js";
import { AFTER_OFFER_STATUSES, buildAfterOffer, isCurrentItem } from "../utils/afterOffer.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { afterOfferTickSchema } from "../validators/applicationValidators.js";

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

    // Automatic progress: ticking the first checklist item of an application still in "Planning"
    // moves it to "Preparing" (work has started). Only when the student did not choose a status in
    // this same change; they can always set it back by hand. `autoStatus` tells the page it moved.
    let autoStatus = null;
    const ticksNow = (data.checklist || []).some((item) => item.done);
    const tickedBefore = (existing.checklist || []).some((item) => item.done);
    if (existing.status === "planning" && data.status === undefined && ticksNow && !tickedBefore) {
      data.status = "preparing";
      autoStatus = "preparing";
    }

    const zone = studentFallbackZone(data.country ?? existing.country);
    existing.set(stampSubmitted(applyDeadlineInput(data, existing, zone), existing));
    await existing.save();
    res.json({ application: existing, autoStatus });
  } catch (error) {
    console.error("Update application error:", error.message);
    res.status(500).json({ message: "Could not update the application" });
  }
};

// ---------- After an offer (Phase 3, task 14) ----------

// The student's own application, if it has reached "offer"; otherwise sends the error and
// returns null.
async function offerApplication(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ message: "Invalid application id" });
    return null;
  }
  const application = await Application.findOne({ _id: req.params.id, user: req.user._id });
  if (!application) {
    res.status(404).json({ message: "Application not found" });
    return null;
  }
  if (!AFTER_OFFER_STATUSES.includes(application.status)) {
    res.status(409).json({ message: "These checklists open once the application's status is Offer" });
    return null;
  }
  return application;
}

// The published guide for the application's country (any capitals), or null.
const publishedGuideFor = (country) =>
  country
    ? CountryGuide.findOne({ country: { $regex: `^${escapeRegex(country.trim())}$`, $options: "i" }, isPublished: true })
      .select("country en.visaChecklist en.housingTips en.preDeparture bn.visaChecklist bn.housingTips bn.preDeparture sources checkedAt")
      .lean()
    : null;

// GET /api/applications/:id/after-offer
// -> { application: { _id, title, organization, country, status },
//      guide: { country, checkedAt, sources } | null, sections, progress }
export const getAfterOffer = async (req, res) => {
  try {
    const application = await offerApplication(req, res);
    if (!application) return;
    const guide = await publishedGuideFor(application.country);
    const { _id, title, organization, country, status } = application;
    res.json({
      application: { _id, title, organization, country, status },
      guide: guide ? { country: guide.country, checkedAt: guide.checkedAt, sources: guide.sources || [] } : null,
      ...buildAfterOffer(guide, application.afterOfferDone),
    });
  } catch (error) {
    console.error("After-offer error:", error.message);
    res.status(500).json({ message: "Could not load the checklists" });
  }
};

// PATCH /api/applications/:id/after-offer   { item: "visa-3f2a9c01b7", done: true }
export const tickAfterOffer = async (req, res) => {
  try {
    const result = afterOfferTickSchema.safeParse(req.body ?? {});
    if (!result.success) return res.status(400).json({ message: firstIssue(result) });
    const application = await offerApplication(req, res);
    if (!application) return;

    const { item, done } = result.data;
    const guide = await publishedGuideFor(application.country);
    const { sections } = buildAfterOffer(guide);
    if (done && !isCurrentItem(sections, item)) return res.status(400).json({ message: "This checklist item no longer exists. Please reload the page." });

    // Ticks of items an admin has since removed are dropped, so the list never grows without end.
    const kept = application.afterOfferDone.filter((id) => id !== item && isCurrentItem(sections, id));
    application.afterOfferDone = done ? [...kept, item] : kept;
    await application.save();
    const view = buildAfterOffer(guide, application.afterOfferDone);
    res.json({ done: application.afterOfferDone, progress: view.progress });
  } catch (error) {
    console.error("After-offer tick error:", error.message);
    res.status(500).json({ message: "Could not save the tick" });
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
