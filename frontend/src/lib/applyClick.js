// Remembers, for this browser tab, which opportunity's Apply link was clicked last (Phase 4),
// so "Did you apply?" is still asked when the student comes back from the official site,
// even after a reload. Private browsing without sessionStorage simply gets no question.
const KEY = "globentra_apply_clicked";

export function rememberApplyClick(opportunityId) {
  try { sessionStorage.setItem(KEY, opportunityId); } catch { /* no storage: no question */ }
}
export function clickedOn(opportunityId) {
  try { return sessionStorage.getItem(KEY) === opportunityId; } catch { return false; }
}
export function forgetApplyClick() {
  try { sessionStorage.removeItem(KEY); } catch { /* nothing to do */ }
}
