// Application tracker steps, matching backend/src/models/application.js.
// Every status always shows its text label, so meaning never depends on colour alone.
export const applicationStatusOptions = [
  { value: "planning", label: "Planning", hint: "Collecting information", tone: "muted" },
  { value: "preparing", label: "Preparing", hint: "Writing documents", tone: "warm" },
  { value: "submitted", label: "Submitted", hint: "Waiting for an answer", tone: "brand" },
  { value: "interview", label: "Interview", hint: "Invited to the next round", tone: "brand" },
  { value: "offer", label: "Offer", hint: "Accepted or awarded", tone: "brand" },
  { value: "rejected", label: "Not successful", hint: "Try again next intake", tone: "danger" },
  { value: "withdrawn", label: "Withdrawn", hint: "No longer applying", tone: "muted" },
];

export const applicationStatusLabels = Object.fromEntries(applicationStatusOptions.map((o) => [o.value, o.label]));
export const applicationStatusTone = Object.fromEntries(applicationStatusOptions.map((o) => [o.value, o.tone]));

// Still being worked on by the student (shown first, sorted by deadline).
export const ACTIVE_APPLICATION_STATUSES = ["planning", "preparing"];
// Finished: no more action on GLOBENTRA.
export const FINAL_APPLICATION_STATUSES = ["offer", "rejected", "withdrawn"];
