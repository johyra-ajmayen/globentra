import mongoose from "mongoose";

export const TICKET_CATEGORIES = ["account", "payment", "documents", "consultation", "technical", "other"];
// open: waiting for the team; answered: the team replied, waiting for the student; closed: done.
export const TICKET_STATUSES = ["open", "answered", "closed"];
export const LINK_KINDS = ["order", "request"];
export const MAX_OPEN_TICKETS = 5; // open or answered, per student
export const MAX_MESSAGES = 60; // per ticket
export const REOPEN_DAYS = 30; // a closed ticket can be reopened by replying within this many days
export const FIRST_TICKET_NUMBER = 1001;

// A private file attached to one message (an image or a PDF, in the PRIVATE storage area).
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
    from: { type: String, enum: ["student", "team"], required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    authorName: { type: String, trim: true, default: "" }, // shown to the student: "GLOBENTRA team" for the team
    body: { type: String, trim: true, required: true },
    attachment: { type: attachmentSchema, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// A support ticket (Phase 5): a signed-in student asks for help and talks with the team on the site.
const supportTicketSchema = new mongoose.Schema(
  {
    number: { type: Number, required: true, unique: true }, // shown as "#1001"
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    subject: { type: String, trim: true, required: true },
    category: { type: String, enum: TICKET_CATEGORIES, required: true },
    status: { type: String, enum: TICKET_STATUSES, default: "open" },
    // Optional: the order or document request it is about (the title is copied, as it may change).
    link: {
      kind: { type: String, enum: [...LINK_KINDS, ""], default: "" },
      id: { type: mongoose.Schema.Types.ObjectId, default: null },
      label: { type: String, trim: true, default: "" },
    },
    messages: { type: [messageSchema], default: [] },
    lastMessageAt: { type: Date, default: Date.now },
    closedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: (doc, ret) => { delete ret.__v; return ret; } },
  }
);

supportTicketSchema.index({ user: 1, lastMessageAt: -1 });
supportTicketSchema.index({ status: 1, lastMessageAt: -1 });

const SupportTicket = mongoose.model("SupportTicket", supportTicketSchema);
export default SupportTicket;
