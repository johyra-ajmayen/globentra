import { useState } from "react";
import { Link2, Link2Off, Loader2, RefreshCw } from "lucide-react";
import Badge from "../Badge";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/opportunityOptions";

// Official-link health (Module 21): how the result of an automatic link check is shown to admins.
const linkStatusLabels = {
  ok: "Link works",
  moved: "Link moved",
  unsure: "Link unconfirmed",
  broken: "Link broken",
  blocked: "Link refused",
};
const tones = { ok: "brand", moved: "warm", unsure: "warm", broken: "danger", blocked: "danger" };

export function LinkStatusBadge({ linkCheck }) {
  if (!linkCheck) return <Badge tone="muted">Link not checked</Badge>;
  const Icon = linkCheck.status === "ok" ? Link2 : Link2Off;
  return (
    <Badge tone={tones[linkCheck.status] || "muted"}>
      <Icon size={11} aria-hidden="true" /> {linkStatusLabels[linkCheck.status] || linkCheck.status}
    </Badge>
  );
}

// The side panel on an opportunity's admin page: last result + "Check now".
export function LinkHealthPanel({ opportunityId, officialLink, linkCheck, onChecked }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function checkNow() {
    setBusy(true);
    setError("");
    try {
      const data = await api(`/admin/opportunities/${opportunityId}/check-link`, { method: "POST" });
      onChecked(data.linkCheck);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  const movedElsewhere = linkCheck?.finalUrl && linkCheck.finalUrl !== officialLink;

  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <h2 className="font-sans text-xs font-semibold uppercase tracking-wide text-ink-muted">Official link</h2>
      {/* aria-live: the new result is read out after "Check now" */}
      <div aria-live="polite" className="mt-2 space-y-1.5 text-sm">
        <LinkStatusBadge linkCheck={linkCheck} />
        {linkCheck ? (
          <>
            {linkCheck.note && <p className="leading-6 text-ink-muted">{linkCheck.note}</p>}
            {movedElsewhere && (
              <p className="break-all text-xs text-ink-muted">Ends at: {linkCheck.finalUrl}</p>
            )}
            <p className="text-xs text-ink-muted">
              Checked {formatDate(linkCheck.checkedAt)}{linkCheck.httpStatus ? ` · HTTP ${linkCheck.httpStatus}` : ""}
            </p>
          </>
        ) : (
          <p className="text-xs leading-5 text-ink-muted">The server has not visited this link yet.</p>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger-text">{error}</p>}
      <button
        type="button"
        onClick={checkNow}
        disabled={busy}
        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-brand-soft disabled:opacity-60"
      >
        {busy ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <RefreshCw size={14} aria-hidden="true" />}
        {busy ? "Checking…" : "Check link now"}
      </button>
      <p className="mt-2 text-xs leading-5 text-ink-muted">
        An automatic check only shows that the page opens. It does not confirm the details are still correct.
      </p>
    </div>
  );
}
