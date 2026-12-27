import User from "../models/user.js";
import SavedOpportunity from "../models/savedOpportunity.js";
import Application from "../models/application.js";
import DocumentRequest from "../models/documentRequest.js";
import Order, { PAYABLE_STATUSES } from "../models/order.js";
import Notification from "../models/notification.js";
import SavedSearch from "../models/savedSearch.js";
import CommunityPost from "../models/communityPost.js";
import CommunityAnswer from "../models/communityAnswer.js";
import Consultation from "../models/consultation.js";
import CostPlan from "../models/costPlan.js";
import InterviewPractice from "../models/interviewPractice.js";
import SupportTicket from "../models/supportTicket.js";
import ServiceInterest from "../models/serviceInterest.js";
import { listFiles } from "./storage.js";
import { deleteUploadIfUnused } from "./fileUsage.js";

// Removes one account and everything GLOBENTRA keeps about it (Module 15). Used by
// "Delete my account" (accountController) and by `npm run cleanup:example-accounts`.
// The caller checks who may do this (password, last admin, ...).
export async function removeUserAndData(userId) {
  // Waitlists of upcoming services (Phase 6) are kept by email, not by account.
  const owner = await User.findById(userId).select("email").lean();
  const requests = await DocumentRequest.find({ user: userId }).select("userFile correctedFile").lean();
  // Support tickets (Phase 5): their attachments, including files the team attached in replies.
  const tickets = await SupportTicket.find({ user: userId }).select("messages.attachment").lean();
  const ticketFiles = tickets.flatMap((t) => t.messages.map((m) => m.attachment?.fileUrl)).filter(Boolean);
  // Enquiries: files sent with their messages (medical reports, passport copies…).
  const enquiryFilter = { $or: [{ user: userId }, ...(owner?.email ? [{ email: owner.email }] : [])] };
  const enquiries = await ServiceInterest.find(enquiryFilter).select("messages.attachment").lean();
  const enquiryFiles = enquiries.flatMap((e) => (e.messages || []).map((m) => m.attachment?.fileUrl)).filter(Boolean);

  // 1. The person's own records.
  await Promise.all([
    SupportTicket.deleteMany({ user: userId }),
    // Enquiries can hold medical or family details: all of them go, by account and by email.
    ServiceInterest.deleteMany(enquiryFilter),
    SavedOpportunity.deleteMany({ user: userId }),
    Application.deleteMany({ user: userId }),
    Notification.deleteMany({ user: userId }),
    DocumentRequest.deleteMany({ user: userId }),
    SavedSearch.deleteMany({ user: userId }),
    CostPlan.deleteMany({ user: userId }),
    InterviewPractice.deleteMany({ user: userId }),
    // Community (task 15): their answers, and their posts with the answers others gave on them.
    // Their answers with the replies to them, and their "helpful" marks and reports elsewhere.
    CommunityAnswer.find({ author: userId }).select("_id").lean()
      .then((mine) => CommunityAnswer.deleteMany({ $or: [{ author: userId }, { parent: { $in: mine.map((a) => a._id) } }] })),
    CommunityAnswer.updateMany({}, { $pull: { helpful: userId, reports: { by: userId } } }),
    CommunityPost.updateMany({}, { $pull: { helpful: userId, reports: { by: userId } } }),
    CommunityPost.find({ author: userId }).select("_id").lean()
      .then((posts) => Promise.all([
        CommunityAnswer.deleteMany({ post: { $in: posts.map((p) => p._id) } }),
        CommunityPost.deleteMany({ author: userId }),
      ])),
  ]);

  // 1b. Consultations (Phase 5): a booking still to come goes back to "open" so another student
  //     can take the time; past ones stay in the advisor's history without the link to the person.
  await Consultation.updateMany(
    { student: userId, status: "booked", startsAt: { $gt: new Date() } },
    { $set: { status: "open", student: null, service: "", topic: "", question: "", meetingLink: "", bookedAt: null } }
  );
  await Consultation.updateMany({ student: userId }, { $set: { student: null, question: "" } });

  // 2. Orders are financial records: unpaid ones are cancelled, and all of them are anonymised
  //    (amounts, dates and references stay; the link to the person is removed).
  const now = new Date();
  await Order.updateMany({ user: userId, status: { $in: PAYABLE_STATUSES } }, { $set: { status: "cancelled", cancelledAt: now } });
  await Order.updateMany({ user: userId }, { $set: { user: null, customerDeleted: true } });

  // 3. Files: drafts and returned files of their requests, plus any private upload carrying their
  //    id that was never attached. Each is removed only if nothing else still uses it.
  const files = new Set([...requests.flatMap((r) => [r.userFile?.fileUrl, r.correctedFile?.fileUrl]).filter(Boolean), ...ticketFiles, ...enquiryFiles]);
  for (const file of await listFiles(`private/${userId}-`).catch(() => [])) files.add(`/${file.key}`);
  for (const fileUrl of files) await deleteUploadIfUnused(fileUrl);

  // 4. Finally the account itself. Any token it had stops working at once (user not found).
  await User.deleteOne({ _id: userId });
}
