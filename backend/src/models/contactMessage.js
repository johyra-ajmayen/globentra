import mongoose from "mongoose";

export const CONTACT_STATUSES = ["new", "handled"];

// A message sent from the Contact page (Module 31). Admins read it in Admin -> Messages and
// answer by email. Only what the sender typed is stored (no IP address).
const contactMessageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    subject: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    language: { type: String, enum: ["en", "bn"], default: "en" }, // the language the page was in
    status: { type: String, enum: CONTACT_STATUSES, default: "new" },
    handledAt: { type: Date, default: null },
    handledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

contactMessageSchema.index({ status: 1, createdAt: -1 });

const ContactMessage = mongoose.model("ContactMessage", contactMessageSchema);
export default ContactMessage;
