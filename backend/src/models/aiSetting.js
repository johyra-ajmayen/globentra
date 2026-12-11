import mongoose from "mongoose";

// Which AI answers the students (Admin -> AI assistant). One record only (key "main").
// provider: null = follow AI_PROVIDER from the server settings. The API KEYS are never stored here:
// they stay in the server's environment (Render), and this record only says which one to use.
export const AI_CHOICES = ["mock", "gemini", "claude", "openai"];

const aiSettingSchema = new mongoose.Schema(
  {
    key: { type: String, default: "main", unique: true },
    provider: { type: String, enum: AI_CHOICES, default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

const AiSetting = mongoose.model("AiSetting", aiSettingSchema);
export default AiSetting;
