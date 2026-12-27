import mongoose from "mongoose";
import Consultation, { CONSULTATION_SERVICES } from "../models/consultation.js";
import { MAX_SLOTS_PER_REQUEST, adminUpdateSchema, bookSchema, createSlotsSchema } from "../validators/consultationValidators.js";
import { BANGLADESH_TIME_ZONE, zonedToUtc } from "../utils/timeZones.js";
import { audit } from "../utils/audit.js";
import { text } from "../utils/requestHelpers.js";
import { tellAdvisorCancelled, tellBooked, tellLinkAdded, tellStudentCancelled } from "../utils/consultationNotices.js";

// Free video consultations (Phase 5). Students: see free times, book one, cancel it.
// Admins: open times, see bookings, add the video link, mark done/missed, cancel.

const firstIssue = (result) => result.error.issues[0].message;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// A booking (and a student's cancellation) must be at least this far ahead, so the advisor has
// time to prepare and to send the link.
export const NOTICE_HOURS = 2;
// A booked consultation counts as "upcoming" until 2 hours after it started (it may be running).
const upcomingSince = (now) => new Date(now.getTime() - 2 * HOUR);

// What a student sees of their own consultation (nothing about who else booked what).
const STUDENT_FIELDS = "startsAt durationMinutes status service topic question meetingLink cancelReason";
const asService = (value) => (CONSULTATION_SERVICES.includes(text(value)) ? text(value) : "");

// ================= students =================

// GET /api/consultations/slots?service=medical -> the free times from 2 hours from now, for the
// next 60 days. With a service: only the times open to that service (its own and "any service").
export const listOpenSlots = async (req, res) => {
  try {
    const now = Date.now();
    const service = asService(req.query.service);
    const slots = await Consultation.find({
      status: "open",
      startsAt: { $gt: new Date(now + NOTICE_HOURS * HOUR), $lte: new Date(now + 60 * DAY) },
      ...(service ? { forService: { $in: ["", service] } } : {}),
    })
      .sort({ startsAt: 1 })
      .limit(200)
      .select("startsAt durationMinutes forService")
      .lean();
    res.json({ slots });
  } catch (error) {
    console.error("List consultation slots error:", error.message);
    res.status(500).json({ message: "Could not load the free times" });
  }
};

// GET /api/consultations/mine -> { upcoming (or null), past: [...] }
export const listMine = async (req, res) => {
  try {
    const now = new Date();
    const mine = await Consultation.find({ student: req.user._id }).sort({ startsAt: -1 }).limit(30).select(STUDENT_FIELDS).lean();
    const isUpcoming = (c) => c.status === "booked" && c.startsAt > upcomingSince(now);
    res.json({ upcoming: mine.find(isUpcoming) || null, past: mine.filter((c) => !isUpcoming(c)) });
  } catch (error) {
    console.error("List my consultations error:", error.message);
    res.status(500).json({ message: "Could not load your consultations" });
  }
};

const hasUpcoming = (userId, now, exceptId = null) =>
  Consultation.countDocuments({
    student: userId,
    status: "booked",
    startsAt: { $gt: upcomingSince(now) },
    ...(exceptId ? { _id: { $ne: exceptId } } : {}),
  });

// POST /api/consultations/:id/book  { service, topic, question }
export const bookSlot = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid time slot" });
    const parsed = bookSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });

    const now = new Date();
    if (await hasUpcoming(req.user._id, now)) {
      return res.status(409).json({ message: "You already have a consultation booked. Cancel it first to choose another time.", code: "ALREADY_BOOKED" });
    }

    // ONE atomic step: only a slot that is still open (and far enough ahead) becomes yours, so two
    // students clicking the same time at the same moment cannot both get it.
    const booked = await Consultation.findOneAndUpdate(
      // A time opened for one service can only be booked for that service.
      { _id: req.params.id, status: "open", forService: { $in: ["", parsed.data.service] }, startsAt: { $gt: new Date(now.getTime() + NOTICE_HOURS * HOUR) } },
      { $set: { status: "booked", student: req.user._id, service: parsed.data.service, topic: parsed.data.topic, question: parsed.data.question, bookedAt: now, meetingLink: "", cancelReason: "" } },
      { returnDocument: "after" }
    );
    if (!booked) {
      const exists = await Consultation.findById(req.params.id).select("status forService").lean();
      if (exists?.status === "open" && exists.forService && exists.forService !== parsed.data.service) {
        return res.status(409).json({ message: "This time is kept for another service. Please choose another time.", code: "WRONG_SERVICE" });
      }
      return exists
        ? res.status(409).json({ message: "Sorry, this time was just taken or is no longer available. Please choose another.", code: "SLOT_TAKEN" })
        : res.status(404).json({ message: "Time slot not found" });
    }

    // Two bookings sent at the same moment by the same student: keep only the first.
    if (await hasUpcoming(req.user._id, now, booked._id)) {
      await Consultation.updateOne({ _id: booked._id, student: req.user._id }, { $set: { status: "open", student: null, service: "", topic: "", question: "", bookedAt: null } });
      return res.status(409).json({ message: "You already have a consultation booked. Cancel it first to choose another time.", code: "ALREADY_BOOKED" });
    }

    await tellBooked(booked, req.user);
    res.status(201).json({ consultation: await Consultation.findById(booked._id).select(STUDENT_FIELDS).lean() });
  } catch (error) {
    console.error("Book consultation error:", error.message);
    res.status(500).json({ message: "Could not book this time" });
  }
};

// POST /api/consultations/:id/cancel -> gives the time back (it becomes open for others).
export const cancelMine = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid consultation" });
    const now = new Date();
    const before = await Consultation.findOneAndUpdate(
      { _id: req.params.id, student: req.user._id, status: "booked", startsAt: { $gt: new Date(now.getTime() + NOTICE_HOURS * HOUR) } },
      { $set: { status: "open", student: null, service: "", topic: "", question: "", meetingLink: "", bookedAt: null } }
    );
    if (!before) {
      const mine = await Consultation.findOne({ _id: req.params.id, student: req.user._id, status: "booked" }).select("_id").lean();
      return mine
        ? res.status(409).json({ message: `It is less than ${NOTICE_HOURS} hours before your consultation. Please contact us instead.` })
        : res.status(404).json({ message: "Consultation not found" });
    }
    await tellStudentCancelled(before, req.user.fullName);
    res.json({ message: "Consultation cancelled." });
  } catch (error) {
    console.error("Cancel consultation error:", error.message);
    res.status(500).json({ message: "Could not cancel the consultation" });
  }
};

// ================= admins =================

const VIEWS = {
  // Booked and still to come (or running): the ones to prepare and to add links to.
  upcoming: (now) => ({ filter: { status: "booked", startsAt: { $gt: upcomingSince(now) } }, sort: { startsAt: 1 } }),
  // Free times not taken yet.
  open: (now) => ({ filter: { status: "open", startsAt: { $gt: now } }, sort: { startsAt: 1 } }),
  // Everything finished: done, missed, cancelled, and booked ones whose time has passed.
  past: (now) => ({
    filter: { $or: [{ status: { $in: ["done", "missed", "cancelled"] } }, { status: "booked", startsAt: { $lte: upcomingSince(now) } }] },
    sort: { startsAt: -1 },
  }),
};

// Only one service: bookings made for it, and free times open to it (its own and "any").
const serviceFilter = (view, service) => {
  if (!service) return {};
  return view === "open" ? { forService: { $in: ["", service] } } : { service };
};

// GET /api/admin/consultations?view=upcoming|open|past&service=medical
// counts: for the chosen service (or all); byService: upcoming bookings per service, for the chips.
export const adminList = async (req, res) => {
  try {
    const now = new Date();
    const view = VIEWS[text(req.query.view)] ? text(req.query.view) : "upcoming";
    const service = asService(req.query.service);
    const { filter, sort } = VIEWS[view](now);
    const upcomingFilter = { ...VIEWS.upcoming(now).filter, ...serviceFilter("upcoming", service) };
    const [consultations, upcoming, open, needsLink, perService] = await Promise.all([
      Consultation.find({ ...filter, ...serviceFilter(view, service) }).sort(sort).limit(100).populate("student", "fullName email").lean(),
      Consultation.countDocuments(upcomingFilter),
      Consultation.countDocuments({ ...VIEWS.open(now).filter, ...serviceFilter("open", service) }),
      Consultation.countDocuments({ ...upcomingFilter, meetingLink: "" }),
      Consultation.aggregate([{ $match: VIEWS.upcoming(now).filter }, { $group: { _id: "$service", count: { $sum: 1 } } }]),
    ]);
    // Bookings from before services existed have no service: they were all about studying.
    const byService = Object.fromEntries(CONSULTATION_SERVICES.map((s) => [s, 0]));
    for (const row of perService) byService[row._id || "study"] += row.count;
    res.json({ consultations, view, service, counts: { upcoming, open, needsLink }, byService });
  } catch (error) {
    console.error("Admin list consultations error:", error.message);
    res.status(500).json({ message: "Could not load the consultations" });
  }
};

// The slot start times for "date, from-to, N-minute slots", typed in Bangladesh time.
export function slotTimes({ date, from, to, minutes }) {
  const toMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
  const pad = (n) => String(n).padStart(2, "0");
  const starts = [];
  for (let m = toMinutes(from); m + minutes <= toMinutes(to); m += minutes) {
    starts.push(zonedToUtc(date, `${pad(Math.floor(m / 60))}:${pad(m % 60)}`, BANGLADESH_TIME_ZONE));
  }
  return starts;
}

// POST /api/admin/consultations  { date, from, to, minutes, service? ("" = any service) }
export const adminCreateSlots = async (req, res) => {
  try {
    const parsed = createSlotsSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const starts = slotTimes(parsed.data);
    if (starts.length === 0) return res.status(400).json({ message: "The time range is shorter than one slot" });
    if (starts.length > MAX_SLOTS_PER_REQUEST) {
      return res.status(400).json({ message: `That makes ${starts.length} slots; add at most ${MAX_SLOTS_PER_REQUEST} at a time` });
    }
    if (starts[0] <= new Date()) return res.status(400).json({ message: "These times are in the past" });

    // A time that already has an open or booked slot is skipped (adding the same evening twice
    // does not create doubles).
    const taken = new Set(
      (await Consultation.find({ startsAt: { $in: starts }, status: { $in: ["open", "booked"] } }).select("startsAt").lean())
        .map((c) => c.startsAt.getTime())
    );
    const fresh = starts.filter((s) => !taken.has(s.getTime()));
    if (fresh.length) {
      await Consultation.insertMany(fresh.map((startsAt) => ({ startsAt, durationMinutes: parsed.data.minutes, forService: parsed.data.service, createdBy: req.user._id })));
      await audit(req, { action: "consultation.slots", targetType: "consultation", summary: `Opened ${fresh.length} consultation time(s) on ${parsed.data.date}${parsed.data.service ? ` for ${parsed.data.service}` : ""}` });
    }
    res.status(201).json({ created: fresh.length, skipped: starts.length - fresh.length });
  } catch (error) {
    console.error("Create consultation slots error:", error.message);
    res.status(500).json({ message: "Could not add the times" });
  }
};

// PATCH /api/admin/consultations/:id  { meetingLink?, status?: done|missed|cancelled, cancelReason? }
export const adminUpdate = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid consultation" });
    const parsed = adminUpdateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const { meetingLink, status, cancelReason } = parsed.data;

    const c = await Consultation.findById(req.params.id);
    if (!c) return res.status(404).json({ message: "Consultation not found" });
    if (c.status !== "booked") {
      return res.status(409).json({ message: c.status === "open" ? "Nobody has booked this time. Delete it instead." : "This consultation is already closed." });
    }

    const linkChanged = meetingLink !== undefined && meetingLink !== c.meetingLink;
    if (meetingLink !== undefined) c.meetingLink = meetingLink;
    if (status) {
      c.status = status;
      if (status === "cancelled") c.cancelReason = cancelReason || "";
    }
    await c.save();

    if (status === "cancelled") {
      await tellAdvisorCancelled(c, c.student);
      await audit(req, { action: "consultation.cancel", targetType: "consultation", targetId: c._id, summary: "Cancelled a booked consultation" });
    } else if (status) {
      await audit(req, { action: `consultation.${status}`, targetType: "consultation", targetId: c._id, summary: `Marked a consultation as ${status}` });
    }
    if (linkChanged) {
      if (c.meetingLink && c.status === "booked") await tellLinkAdded(c);
      await audit(req, { action: "consultation.link", targetType: "consultation", targetId: c._id, summary: c.meetingLink ? "Set the video link of a consultation" : "Removed the video link of a consultation" });
    }
    res.json({ consultation: await Consultation.findById(c._id).populate("student", "fullName email").lean() });
  } catch (error) {
    console.error("Update consultation error:", error.message);
    res.status(500).json({ message: "Could not update the consultation" });
  }
};

// DELETE /api/admin/consultations/:id -> only a time nobody has booked.
export const adminDeleteSlot = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid consultation" });
    const deleted = await Consultation.findOneAndDelete({ _id: req.params.id, status: "open" });
    if (!deleted) {
      const exists = await Consultation.exists({ _id: req.params.id });
      return exists
        ? res.status(409).json({ message: "This time has been booked. Cancel the consultation instead, so the student is told." })
        : res.status(404).json({ message: "Time slot not found" });
    }
    await audit(req, { action: "consultation.delete", targetType: "consultation", targetId: deleted._id, summary: "Deleted an open consultation time" });
    res.json({ message: "Time removed." });
  } catch (error) {
    console.error("Delete consultation slot error:", error.message);
    res.status(500).json({ message: "Could not remove the time" });
  }
};
