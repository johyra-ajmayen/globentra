import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ListChecks, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

// "Track my application" on an opportunity page.
// Adds the opportunity to My Applications (with its required documents as a checklist),
// or links to it if the student is already tracking it.
export default function TrackApplicationButton({ opportunityId }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  // The answer remembers which opportunity it is for. applicationId: "" = not tracked, otherwise its id.
  const [check, setCheck] = useState({ forId: null, applicationId: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Logged-in users: find out whether this opportunity is already in their tracker.
  useEffect(() => {
    if (!user) return;
    let ignore = false;
    api(`/applications?opportunity=${opportunityId}`)
      .then((data) => { if (!ignore) setCheck({ forId: opportunityId, applicationId: data.applications[0]?._id || "" }); })
      .catch(() => { if (!ignore) setCheck({ forId: opportunityId, applicationId: "" }); });
    return () => { ignore = true; };
  }, [user, opportunityId]);

  const checking = user && check.forId !== opportunityId;
  const applicationId = check.forId === opportunityId ? check.applicationId : null;

  async function handleTrack() {
    // Not logged in: sign in first, then come back to this page.
    if (!user) {
      navigate("/login", { state: { from: location } });
      return;
    }
    setError("");
    setBusy(true);
    try {
      const data = await api("/applications", { method: "POST", body: { opportunityId } });
      setCheck({ forId: opportunityId, applicationId: data.application._id });
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  const buttonClass =
    "flex w-full items-center justify-center gap-2 rounded-xl border border-brand-text px-4 py-2.5 text-sm font-semibold text-brand-text transition hover:bg-brand-soft disabled:opacity-60";

  if (applicationId) {
    return (
      <Link to="/applications" className={buttonClass}>
        <ListChecks size={16} aria-hidden="true" /> {t("track.tracking")}
      </Link>
    );
  }

  return (
    <div>
      <button type="button" onClick={handleTrack} disabled={busy || checking} className={buttonClass}>
        {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <ListChecks size={16} aria-hidden="true" />}
        {t("track.start")}
      </button>
      {error && <p role="alert" className="mt-1 text-center text-xs text-danger-text">{error}</p>}
    </div>
  );
}
