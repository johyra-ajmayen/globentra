import { api } from "./api";

// Puts an opportunity in the signed-in student's My Applications as Submitted: it creates the
// application if it is not tracked yet, or moves a Planning/Preparing one to Submitted. Later
// stages (interview, offer...) are left alone.
// Returns the status it now has: "submitted", or the later status it already had.
// Used by "Did you apply?" (components/AppliedPrompt.jsx) and the demo portal (pages/DemoApplyPage.jsx).
const BEFORE_SUBMITTED = ["planning", "preparing"];

export async function markApplied(opportunityId) {
  const { applications } = await api(`/applications?opportunity=${encodeURIComponent(opportunityId)}`);
  const existing = applications[0];
  if (!existing) {
    await api("/applications", { method: "POST", body: { opportunityId, status: "submitted" } });
    return "submitted";
  }
  if (BEFORE_SUBMITTED.includes(existing.status)) {
    await api(`/applications/${existing._id}`, { method: "PATCH", body: { status: "submitted" } });
    return "submitted";
  }
  return existing.status;
}
