import mongoose from "mongoose";

// When a scheduled job last ran (feature 3). Lets a daily job run once a day even when the server
// restarts often (free hosting) or several copies of the server run at the same time.
const jobRunSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true },
    lastRunAt: { type: Date, default: null },
    lastResult: { type: mongoose.Schema.Types.Mixed, default: null }, // counts only, for the admin page
  },
  { timestamps: false }
);

const JobRun = mongoose.model("JobRun", jobRunSchema);
export default JobRun;
