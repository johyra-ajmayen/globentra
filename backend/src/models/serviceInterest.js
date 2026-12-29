import mongoose from "mongoose";

// ============================================================================
// Service enquiries (Phase 6, then the all-audience case workflow): medical treatment abroad,
// travel, overseas jobs, academic careers and relocation. Anyone can ask for free help on a
// service's page (/services/:kind). Each enquiry is a small CASE:
//
// - a human-readable reference ("MED-1001"), given when it is created;
// - a status from NEW to CLOSED, with a history of who changed it, when and why;
// - messages between the customer and the team (the customer sees these), and private
//   internal notes (only admins see these; never sent to the customer);
// - a "next step" the customer sees, an estimate/quote they can accept or decline, and the
//   admin handling it.
//
// Signed-in people's enquiries belong to their account (user). A visitor's enquiry is linked
// to their account later, when they sign in with the same VERIFIED email.
// (The model began as a waitlist for these services, hence its name and collection.)
// ============================================================================

// "study" = paid help for students (university application files, scholarship applications, CV/SOP,
// study documents). It has no service page of its own: it is chosen on the Pricing page.
export const SERVICE_KINDS = ["medical", "travel", "jobs", "academic", "relocation", "study"];
// The reference's prefix per service: "MED-1001".
export const REFERENCE_PREFIX = { medical: "MED", travel: "TRV", jobs: "JOB", academic: "ACA", relocation: "REL", study: "STU" };
export const FIRST_ENQUIRY_NUMBER = 1001;

// The case statuses, in the order a case usually moves through them.
export const ENQUIRY_STATUSES = [
  "new",               // just sent, nobody has looked at it yet
  "acknowledged",      // the team has seen it and replied that they are on it
  "under-review",      // the team is working out the options
  "waiting-customer",  // the team asked the customer something
  "proposal",          // options/proposal prepared for the customer
  "awaiting-decision", // an estimate/quote was sent; the customer decides
  "in-progress",       // the customer went ahead; the team is helping
  "completed",         // the help was given
  "closed",            // finished (also without going ahead)
  "cancelled",         // the customer or the team cancelled it
];
// Older entries said "contacted" (the waitlist's "Replied"); it reads as "acknowledged".
export const LEGACY_STATUSES = ["contacted"];
export const INTEREST_STATUSES = ENQUIRY_STATUSES; // the name the validators and admin list use
export const FINAL_STATUSES = ["completed", "closed", "cancelled"];
export const CONTACT_WAYS = ["email", "phone", "whatsapp"];
export const QUOTE_STATUSES = ["proposed", "accepted", "declined", "withdrawn"];
export const MAX_ENQUIRY_MESSAGES = 60;
export const MAX_ENQUIRY_NOTES = 60;
// The team aims to reply within 2 working days (Sunday to Thursday, not public holidays):
// see utils/workingDays.js for when a reply is due and when an enquiry counts as overdue.

// The short service-specific questions on each service's form (all optional).
export const DETAIL_KEYS = {
  medical: ["patient", "area"],                    // who needs care; treatment area
  travel: ["dates", "travellers", "budget"],       // approximate dates; how many people; budget in taka
  jobs: ["field", "experience"],                   // job field; years of experience
  academic: ["position", "field"],                 // kind of position; subject
  relocation: ["moving", "purpose"],               // who is moving; why
  study: ["level", "subject"],                     // degree level; subject
};

export const statusOf =(entry) => (entry?.status === "contacted" ? "acknowledged" : entry?.status || "new");

// A message the customer can see: from the customer or from the team.
// A private file sent with a message (a report, a passport copy, a checklist PDF): a picture or a
// PDF in the PRIVATE storage area. Only the enquiry's customer and admins can open it, through a
// short-lived signed link; its stored path is never sent to the browser.
const attachmentSchema = new mongoose.Schema(
  {
    fileUrl: { type: String, required: true }, // "/private/<uploaderId>-<time>-<random>.<ext>"
    fileName: { type: String, trim: true, default: "" },
    fileSize: { type: Number, default: 0 },
    fileType: { type: String, default: "" },
  },
  { _id: false }
);

const messageSchema = new mongoose.Schema(
  {
    from: { type: String, enum: ["customer", "team"], required: true },
    auto: { type: Boolean, default: false }, // sent by the site itself (the first acknowledgement, reminders)
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    body: { type: String, trim: true, required: true },
    attachment: { type: attachmentSchema, default: null },
    // Staff work is checked by an admin before the customer sees it:
    //   "" = sent (the customer sees it), "waiting" = waiting for an admin,
    //   "returned" = the admin sent it back to the staff member with reviewNote.
    // askCustomer is kept so approving does what the staff member asked for.
    review: { type: String, enum: ["", "waiting", "returned"], default: "" },
    reviewNote: { type: String, trim: true, maxlength: 1000, default: "" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    askCustomer: { type: Boolean, default: false },
    // A team message whose file is the finished work (a completed application file, a final SOP):
    // the customer finds it under "Your finished documents".
    deliverable: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// The detailed form of "Apply and pay" (Pricing page): who the person is, their studies and what
// they are applying for. Short texts only; documents are sent as messages with files.
const applicationSchema = new mongoose.Schema(
  {
    package: { type: mongoose.Schema.Types.ObjectId, ref: "ServicePackage", default: null },
    packageTitle: { type: String, trim: true, default: "" },
    dateOfBirth: { type: String, trim: true, default: "" },   // "2003-05-14"
    address: { type: String, trim: true, default: "" },
    passportStatus: { type: String, trim: true, default: "" }, // "valid until 2030", "applied"
    education: { type: String, trim: true, default: "" },      // highest qualification
    institution: { type: String, trim: true, default: "" },
    result: { type: String, trim: true, default: "" },         // GPA / CGPA / class
    englishTest: { type: String, trim: true, default: "" },    // "IELTS 6.5", "none yet"
    target: { type: String, trim: true, default: "" },         // university / programme / purpose
    opportunity: { type: mongoose.Schema.Types.ObjectId, ref: "Opportunity", default: null },
    opportunityTitle: { type: String, trim: true, default: "" },
    deadline: { type: String, trim: true, default: "" },       // "2027-03-31"
    notes: { type: String, trim: true, default: "" },
    termsAcceptedAt: { type: Date, default: null },
    submittedAt: { type: Date, default: null },
  },
  { _id: false }
);

// A private note for the team only.
const noteSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    authorName: { type: String, trim: true, default: "" },
    body: { type: String, trim: true, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// One status change. "reason" is for the team (the customer sees the status and date).
const historySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    reason: { type: String, trim: true, default: "" },
    by: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    byName: { type: String, trim: true, default: "" }, // "Customer", "System" or the admin's name
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

// An estimate or quote in taka, with what it includes and excludes, until when it is valid.
const quoteSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, default: "" },
    amount: { type: Number, min: 0, required: true },
    currency: { type: String, enum: ["BDT"], default: "BDT" },
    kind: { type: String, enum: ["estimate", "quote"], default: "estimate" }, // estimate = may change
    includes: { type: [String], default: [] },
    excludes: { type: [String], default: [] },
    note: { type: String, trim: true, default: "" },
    validUntil: { type: Date, default: null },
    status: { type: String, enum: QUOTE_STATUSES, default: "proposed" },
    sentAt: { type: Date, default: Date.now },
    decidedAt: { type: Date, default: null },
    declineReason: { type: String, trim: true, default: "" },
    // After acceptance: the order that pays it (none when the amount is 0) and whether it is paid.
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
    paymentStatus: { type: String, enum: ["not-required", "unpaid", "paid", "refunded"], default: "not-required" },
  },
  { _id: false }
);

const serviceInterestSchema = new mongoose.Schema(
  {
    number: { type: Number, default: null },        // 1001, 1002… across all services
    reference: { type: String, default: null },     // "MED-1001"
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }, // the customer's account
    service: { type: String, enum: SERVICE_KINDS, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: "" },
    contactBy: { type: String, enum: CONTACT_WAYS, default: "email" }, // how they want the reply
    country: { type: String, trim: true, default: "" },   // where they want to go (optional)
    option: { type: String, trim: true, default: "" },    // the option asked about, e.g. "Knee replacement in Chennai"
    message: { type: String, trim: true, default: "" },   // what they need (the first message)
    // Service-specific answers, e.g. travel dates and travellers, or who is moving. Short texts only.
    details: { type: Map, of: String, default: undefined },
    language: { type: String, enum: ["en", "bn"], default: "en" },
    status: { type: String, enum: [...ENQUIRY_STATUSES, ...LEGACY_STATUSES], default: "new" },
    history: { type: [historySchema], default: [] },
    messages: { type: [messageSchema], default: [] },
    notes: { type: [noteSchema], default: [] },
    nextStep: { type: String, trim: true, default: "" }, // shown to the customer
    quote: { type: quoteSchema, default: null },
    application: { type: applicationSchema, default: null },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    firstReplyAt: { type: Date, default: null },     // the team's first message (for the reply target)
    lastActivityAt: { type: Date, default: Date.now },
    closedAt: { type: Date, default: null },
    // The items of the service's "Get ready" list (1-5) the customer has ticked on the enquiry.
    checklistDone: { type: [Number], default: [] },
    demo: { type: Boolean, default: false },          // fictional, from "npm run demo:live"
    // Kept from the waitlist: when and by whom it was first marked as replied.
    contactedAt: { type: Date, default: null },
    contactedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

// Unique only where set: older entries get their reference from the migration
// (npm run migrate:enquiries).
serviceInterestSchema.index({ "messages.review": 1 });
serviceInterestSchema.index({ reference: 1 }, { unique: true, partialFilterExpression: { reference: { $type: "string" } } });
serviceInterestSchema.index({ number: 1 }, { unique: true, partialFilterExpression: { number: { $type: "number" } } });
// Several enquiries per email and service are allowed now (one OPEN at a time, see the controller).
// (Older databases still have a UNIQUE { service, email } index from the waitlist; the migration
// removes it. This index uses a different field order so the two never clash.)
serviceInterestSchema.index({ email: 1, service: 1, createdAt: -1 });
serviceInterestSchema.index({ service: 1, status: 1, createdAt: -1 });
serviceInterestSchema.index({ user: 1, lastActivityAt: -1 });
serviceInterestSchema.index({ email: 1, user: 1 });

const ServiceInterest = mongoose.model("ServiceInterest", serviceInterestSchema);
export default ServiceInterest;
