import { api } from "./api";

// Puts an opportunity in the signed-in student's My Applications as Submitted: it creates the
// application if it is not tracked yet, or moves a Planning/Preparing one to Submitted. Later
// stages (interview, offer...) are left alone.
// Returns { status, application }: status is "submitted" or the later status it already had.
// Used by "Did you apply?" (components/AppliedPrompt.jsx) and the demo portal (pages/DemoApplyPage.jsx).
const BEFORE_SUBMITTED = ["planning", "preparing"];

export async function markApplied(opportunityId) {
  const { applications } = await api(`/applications?opportunity=${encodeURIComponent(opportunityId)}`);
  const existing = applications[0];
  if (!existing) {
    const { application } = await api("/applications", { method: "POST", body: { opportunityId, status: "submitted" } });
    return { status: "submitted", application };
  }
  if (BEFORE_SUBMITTED.includes(existing.status)) {
    const { application } = await api(`/applications/${existing._id}`, { method: "PATCH", body: { status: "submitted" } });
    return { status: "submitted", application };
  }
  return { status: existing.status, application: existing };
}

// Ticks the checklist items whose label is one of `labels` (e.g. the documents uploaded in the
// demo portal). Other items, such as ones the student added, are left as they are. Saves only if
// something changed.
export async function tickChecklist(application, labels) {
  const wanted = new Set(labels.map((label) => label.trim().toLowerCase()));
  const checklist = (application?.checklist || []).map(({ label, done }) => ({
    label,
    done: done || wanted.has(label.trim().toLowerCase()),
  }));
  if (!application?._id || checklist.every((item, i) => item.done === Boolean(application.checklist[i].done))) return application;
  const { application: updated } = await api(`/applications/${application._id}`, { method: "PATCH", body: { checklist } });
  return updated;
}
