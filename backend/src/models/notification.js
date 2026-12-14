import mongoose from "mongoose";

// What a notification is about (used for its icon and for tests).
export const NOTIFICATION_TYPES = [
  "request-status",     // a document request changed status (in review, needs info, completed)
  "request-file",       // a returned/created file is ready
  "request-new",        // (admins) a new document request was submitted
  "request-reply",      // (admins) an applicant answered "needs info"
  "payment-success",    // a payment went through
  "payment-refund",     // an order was refunded
  "application-deadline", // a tracked application's deadline is close
  "opportunity-match",  // a newly published opportunity matches a saved search
  "contact-message",    // (admins) someone wrote through the Contact page
  "service-interest",   // (admins) someone asked for help with a service, replied or decided on an estimate (Phase 6)
  "service-enquiry",    // the team wrote about, updated or sent an estimate for the customer's enquiry
  "maintenance",        // (admins) the daily check archived listings or found broken links
  "community",          // a community post or answer was approved or not, or a question got an answer;
                        // (admins) a new post or answer waits for review
  "consultation",       // a consultation was booked, got its video link, was cancelled, or is soon;
                        // (admins) a student booked or cancelled one (Phase 5)
  "support",            // the team replied to or closed a support ticket; (admins) a new ticket or a student reply (Phase 5)
];

const NINETY_DAYS = 90 * 24 * 60 * 60;

// One in-app notification for ONE user. Private: every query includes { user }.
const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    title: { type: String, required: true, trim: true },
    message: { type: String, trim: true, default: "" },
    link: { type: String, trim: true, default: "" }, // an INTERNAL path like "/document-studio?tab=requests"
    readAt: { type: Date, default: null },
    // Stops the same reminder being created twice (e.g. "deadline in 7 days" for one application).
    dedupeKey: { type: String, default: undefined },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    id: false,
    toJSON: { transform: (doc, ret) => { delete ret.__v; delete ret.dedupeKey; return ret; } },
  }
);

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, readAt: 1 });
notificationSchema.index({ user: 1, dedupeKey: 1 }, { unique: true, partialFilterExpression: { dedupeKey: { $type: "string" } } });
// Old notifications delete themselves after 90 days (MongoDB removes them automatically).
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: NINETY_DAYS });

const Notification = mongoose.model("Notification", notificationSchema);
export default Notification;
