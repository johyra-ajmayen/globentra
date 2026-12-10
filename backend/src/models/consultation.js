import mongoose from "mongoose";

// Free video consultations with an advisor (Phase 5). The admin opens time slots; a signed-in
// student books one; the admin adds the video-call link; afterwards it is marked done or missed.
// ONE record per slot, so a slot can never be booked twice (booking is one atomic update of
// "open" -> "booked", see consultationController.js).
//
//   open      -> free, shown to students
//   booked    -> a student has it (meetingLink may still be empty)
//   done      -> it took place
//   missed    -> the student did not come
//   cancelled -> the advisor cancelled it (the student is told the reason)
// A student who cancels gives the slot back: it becomes "open" again.
export const CONSULTATION_STATUSES = ["open", "booked", "done", "missed", "cancelled"];
export const CONSULTATION_TOPICS = ["choosing", "funding", "documents", "visa", "other"];

const consultationSchema = new mongoose.Schema(
  {
    startsAt: { type: Date, required: true },
    durationMinutes: { type: Number, required: true, min: 15, max: 120 },
    status: { type: String, enum: CONSULTATION_STATUSES, default: "open" },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    topic: { type: String, enum: [...CONSULTATION_TOPICS, ""], default: "" },
    question: { type: String, trim: true, maxlength: 1000, default: "" },
    meetingLink: { type: String, trim: true, default: "" },
    bookedAt: { type: Date, default: null },
    cancelReason: { type: String, trim: true, maxlength: 300, default: "" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

consultationSchema.index({ status: 1, startsAt: 1 });
consultationSchema.index({ student: 1, startsAt: -1 });

const Consultation = mongoose.model("Consultation", consultationSchema);
export default Consultation;
