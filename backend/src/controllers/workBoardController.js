import ServiceInterest, { FINAL_STATUSES, SERVICE_KINDS, statusOf } from "../models/serviceInterest.js";
import User from "../models/user.js";
import Consultation from "../models/consultation.js";
import DocumentRequest from "../models/documentRequest.js";
import SupportTicket from "../models/supportTicket.js";
import { loadHolidays, replyDueAt } from "../utils/workingDays.js";

// ============================================================================
// The work board (Admin -> Work board): all team work in one place, from the real cases.
// GET /api/admin/work?service=medical
//
// Each open service case is in exactly ONE column, the first that fits:
//   overdue          no first reply yet, and the 2 working days are over
//   waitingCheck     a staff member's message waits for an admin
//   returned         an admin sent a staff message back for changes
//   new              nobody has replied yet (still within time)
//   waitingCustomer  the team asked the customer something, or an estimate waits for a decision
//   inProgress       everything else that is still open
// plus "done": cases finished in the last 30 days.
//
// Staff see only their own services, and in "people" only themselves. Admins also get the
// consultations, Document Studio requests and support tickets waiting for the team.
// ============================================================================

const DAY = 24 * 60 * 60 * 1000;
const DONE_DAYS = 30;
export const WORK_COLUMNS = ["overdue", "waitingCheck", "returned", "new", "waitingCustomer", "inProgress", "done"];
const LIST_LIMIT = 25; // cases listed per column (the counts are always complete)

// The one column a case belongs to (see above).
export function columnOf(entry, holidays, now = Date.now()) {
  const status = statusOf(entry);
  if (FINAL_STATUSES.includes(status)) return "done";
  if (!entry.firstReplyAt && replyDueAt(entry.createdAt, holidays).getTime() < now) return "overdue";
  const reviews = (entry.messages || []).map((m) => m.review);
  if (reviews.includes("waiting")) return "waitingCheck";
  if (reviews.includes("returned")) return "returned";
  if (status === "new") return "new";
  if (status === "waiting-customer" || entry.quote?.status === "proposed") return "waitingCustomer";
  return "inProgress";
}

const emptyColumns = () => Object.fromEntries(WORK_COLUMNS.map((c) => [c, 0]));

export const getWorkBoard = async (req, res) => {
  try {
    const now = Date.now();
    const holidays = await loadHolidays();
    const isAdmin = req.user.role === "admin";
    const scope = req.serviceScope; // staff: their services; admins: null
    const visible = scope ? SERVICE_KINDS.filter((s) => scope.includes(s)) : SERVICE_KINDS;
    const service = visible.includes(req.query.service) ? req.query.service : "";
    const services = service ? [service] : visible;

    // Open cases, and the ones finished in the last 30 days.
    const cases = await ServiceInterest.find({
      service: { $in: services },
      $or: [{ status: { $nin: FINAL_STATUSES } }, { updatedAt: { $gte: new Date(now - DONE_DAYS * DAY) } }],
    })
      .select("reference service name status firstReplyAt createdAt updatedAt lastActivityAt assignedTo quote.status messages.review messages.author")
      .populate("assignedTo", "fullName")
      .sort({ lastActivityAt: -1, createdAt: -1 })
      .limit(2000)
      .lean();

    // The team: admins, and staff members of these services.
    const people = await User.find({
      isActive: true,
      $or: [{ role: "admin" }, { role: "staff", staffServices: { $in: services } }],
    }).select("fullName email role staffServices").sort({ role: 1, fullName: 1 }).lean();

    const columns = Object.fromEntries(WORK_COLUMNS.map((c) => [c, { count: 0, cases: [] }]));
    const byService = Object.fromEntries(services.map((s) => [s, emptyColumns()]));
    const byPerson = new Map(people.map((p) => [String(p._id), { assigned: 0, overdue: 0, waitingCheck: 0, returned: 0, done: 0 }]));
    const unassigned = { open: 0 };

    for (const entry of cases) {
      const column = columnOf(entry, holidays, now);
      columns[column].count += 1;
      byService[entry.service][column] += 1;
      if (columns[column].cases.length < LIST_LIMIT) {
        columns[column].cases.push({
          _id: entry._id, reference: entry.reference, service: entry.service, name: entry.name, status: statusOf(entry),
          assignedTo: entry.assignedTo ? { _id: entry.assignedTo._id, fullName: entry.assignedTo.fullName } : null,
          lastActivityAt: entry.lastActivityAt || entry.createdAt, createdAt: entry.createdAt,
        });
      }
      // Per person: cases assigned to them, and staff messages they wrote that are not sent yet.
      const owner = entry.assignedTo && byPerson.get(String(entry.assignedTo._id));
      if (owner) {
        if (column === "done") owner.done += 1; else owner.assigned += 1;
        if (column === "overdue") owner.overdue += 1;
      } else if (column !== "done") {
        unassigned.open += 1;
      }
      for (const m of entry.messages || []) {
        const writer = m.review && m.author && byPerson.get(String(m.author));
        if (writer) writer[m.review === "waiting" ? "waitingCheck" : "returned"] += 1;
      }
    }

    // Staff see their own row only; admins see everyone.
    const shownPeople = (isAdmin ? people : people.filter((p) => String(p._id) === String(req.user._id))).map((p) => ({
      _id: p._id, fullName: p.fullName, email: p.email, role: p.role, services: p.role === "staff" ? p.staffServices : [],
      ...byPerson.get(String(p._id)),
    }));

    // Who is on each service's team (staff members; admins handle every service).
    const teams = Object.fromEntries(services.map((s) => [s, people.filter((p) => p.role === "staff" && p.staffServices?.includes(s)).map((p) => ({ _id: p._id, fullName: p.fullName }))]));

    const result = { service, services, columns, byService, people: shownPeople, unassigned, teams, doneDays: DONE_DAYS };

    // Other work waiting for admins (staff cannot open these areas).
    if (isAdmin) {
      const upcoming = { status: "booked", startsAt: { $gt: new Date(now - 2 * 60 * 60 * 1000) } };
      const consultationService = service ? { service } : {};
      const [booked, needsLink, documents, tickets] = await Promise.all([
        Consultation.countDocuments({ ...upcoming, ...consultationService }),
        Consultation.countDocuments({ ...upcoming, ...consultationService, meetingLink: "" }),
        service ? null : DocumentRequest.aggregate([{ $match: { status: { $ne: "completed" } } }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
        service ? null : SupportTicket.countDocuments({ status: "open" }),
      ]);
      result.other = {
        consultations: { upcoming: booked, needsLink },
        ...(documents ? { documents: Object.fromEntries(documents.map((d) => [d._id, d.n])) } : {}),
        ...(tickets !== null ? { supportOpen: tickets } : {}),
      };
    }
    res.json(result);
  } catch (error) {
    console.error("Work board error:", error.message);
    res.status(500).json({ message: "Could not load the work board" });
  }
};
