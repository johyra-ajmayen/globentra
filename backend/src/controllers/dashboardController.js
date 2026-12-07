import Opportunity from "../models/opportunity.js";
import SavedOpportunity from "../models/savedOpportunity.js";
import DocumentRequest from "../models/documentRequest.js";
import Application, { ACTIVE_STATUSES, WAITING_STATUSES } from "../models/application.js";
import { nextSteps } from "../utils/nextSteps.js";

const DAY = 24 * 60 * 60 * 1000;

// Only the fields the dashboard shows, so the answer stays small.
const OPPORTUNITY_FIELDS = "title type country organization deadline image fundingType";
const REQUEST_FIELDS = "title serviceType documentType status priority paymentStatus targetDeadline correctedFile.fileUrl updatedAt createdAt";

// GET /api/dashboard  (protected: any logged-in user)
// Everything on "My Dashboard", built from REAL data that belongs to the logged-in user.
// Nothing here is invented or hard-coded.
export const getMyDashboard = async (req, res) => {
  try {
    const userId = req.user._id;
    const now = new Date();
    // A deadline is a date without a time and stays open until the END of that day,
    // the same rule the website uses (isClosed in frontend/src/lib/opportunityOptions.js).
    const stillOpen = new Date(now.getTime() - DAY);
    const in60Days = new Date(now.getTime() + 60 * DAY);
    const in30Days = new Date(now.getTime() + 30 * DAY);

    // The ids of the opportunities this user saved (newest save first).
    const savedRows = await SavedOpportunity.find({ user: userId }).sort({ createdAt: -1 }).select("opportunity").lean();
    const savedIds = savedRows.map((row) => row.opportunity);

    const [
      savedPublishedCount,
      upcomingDeadlines,
      requestStatusCounts,
      needsReply,
      recentRequests,
      readyFiles,
      closingSoon,
      applicationStatusCounts,
      applicationDeadlines,
      awaitingPayment,
      trackedIds,
    ] = await Promise.all([
      // Saved opportunities that are still visible to the public (drafts/archived are not counted).
      Opportunity.countDocuments({ _id: { $in: savedIds }, status: "published" }),

      // The user's own shortlist, sorted by the nearest deadline in the next 60 days.
      Opportunity.find({ _id: { $in: savedIds }, status: "published", deadline: { $gte: stillOpen, $lte: in60Days } })
        .sort({ deadline: 1 })
        .limit(5)
        .select(OPPORTUNITY_FIELDS)
        .lean(),

      // How many of the user's document requests are in each status.
      DocumentRequest.aggregate([
        { $match: { user: userId } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),

      // Requests where the team is waiting for the user's answer.
      DocumentRequest.find({ user: userId, status: "needs-info" })
        .sort({ updatedAt: -1 })
        .limit(5)
        .select(REQUEST_FIELDS)
        .lean(),

      // The latest activity on the user's requests.
      DocumentRequest.find({ user: userId })
        .sort({ updatedAt: -1 })
        .limit(5)
        .select(REQUEST_FIELDS)
        .lean(),

      // Requests with a returned (corrected or newly written) file ready to download.
      DocumentRequest.countDocuments({ user: userId, "correctedFile.fileUrl": { $nin: [null, ""] } }),

      // Platform-wide: published opportunities closing in the next 30 days that the user has NOT saved yet.
      Opportunity.find({ status: "published", _id: { $nin: savedIds }, deadline: { $gte: stillOpen, $lte: in30Days } })
        .sort({ deadline: 1 })
        .limit(3)
        .select(OPPORTUNITY_FIELDS)
        .lean(),

      // The user's applications per status (My Applications tracker).
      Application.aggregate([
        { $match: { user: userId } },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),

      // Applications the user is still working on, with the nearest deadlines first.
      Application.find({ user: userId, status: { $in: ACTIVE_STATUSES }, deadline: { $gte: stillOpen, $lte: in60Days } })
        .sort({ deadline: 1 })
        .limit(5)
        .select("title organization country status deadline checklist")
        .lean(),

      // Paid services the user has not paid for yet (the team starts after payment).
      DocumentRequest.countDocuments({ user: userId, paymentStatus: "unpaid" }),

      // Which opportunities the user already tracks (for "start your application" in next steps).
      Application.distinct("opportunity", { user: userId, opportunity: { $ne: null } }),
    ]);

    const appsByStatus = Object.fromEntries(applicationStatusCounts.map((row) => [row._id, row.count]));
    const sumOf = (statuses) => statuses.reduce((sum, s) => sum + (appsByStatus[s] || 0), 0);

    // The dashboard only needs to know IF a returned file exists, never its private path.
    const summarize = ({ correctedFile, ...rest }) => ({ ...rest, hasReturnedFile: Boolean(correctedFile?.fileUrl) });

    // Only progress numbers, not the full checklist, are sent to the dashboard.
    const applicationsSoon = applicationDeadlines.map(({ checklist = [], ...app }) => ({
      ...app,
      checklistDone: checklist.filter((item) => item.done).length,
      checklistTotal: checklist.length,
    }));
    const applicationsTotal = Object.values(appsByStatus).reduce((sum, count) => sum + count, 0);

    const byStatus = Object.fromEntries(requestStatusCounts.map((row) => [row._id, row.count]));
    const requestsTotal = Object.values(byStatus).reduce((sum, count) => sum + count, 0);

    res.json({
      user: { fullName: req.user.fullName },
      saved: {
        count: savedPublishedCount,
        upcomingDeadlines,
      },
      requests: {
        total: requestsTotal,
        pending: byStatus.pending || 0,
        inReview: byStatus["in-review"] || 0,
        needsInfo: byStatus["needs-info"] || 0,
        completed: byStatus.completed || 0,
        readyFiles,
        awaitingPayment,
        needsReply: needsReply.map(summarize),
        recent: recentRequests.map(summarize),
      },
      applications: {
        total: applicationsTotal,
        active: sumOf(ACTIVE_STATUSES),     // planning + preparing
        waiting: sumOf(WAITING_STATUSES),   // submitted + interview
        offers: appsByStatus.offer || 0,
        upcomingDeadlines: applicationsSoon,
      },
      closingSoon,
      // The 2-3 most urgent things to do now (utils/nextSteps.js).
      nextSteps: nextSteps({
        needsReply, awaitingPayment, applications: applicationsSoon, saved: upcomingDeadlines, trackedIds,
        savedCount: savedPublishedCount, trackedCount: applicationsTotal, now,
      }),
    });
  } catch (error) {
    console.error("Dashboard error:", error.message);
    res.status(500).json({ message: "Could not load your dashboard" });
  }
};
