import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { BellRing, Check, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

// "Save this search" on the Opportunity Explorer (Module 20).
// Saves the current filters; the student is then alerted when a matching opportunity is published.
// The parent gives it a `key` made of the filters, so it starts fresh whenever they change.
export default function SaveSearchButton({ filters }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [state, setState] = useState({ status: "idle", message: "" }); // idle | busy | saved | error

  async function handleSave() {
    // Not logged in: sign in first, then come back to this same search.
    if (!user) {
      navigate("/login", { state: { from: location } });
      return;
    }
    setState({ status: "busy", message: "" });
    try {
      const data = await api("/saved-searches", { method: "POST", body: { filters } });
      setState({ status: "saved", message: t("explore.savedAs", { name: data.search.name }) });
    } catch (err) {
      // 409 = this exact search is already saved: that is fine, just say so.
      setState({ status: err.status === 409 ? "saved" : "error", message: err.message });
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {state.status === "saved" ? (
        <span className="inline-flex items-center gap-1 font-semibold text-success-text">
          <Check size={14} aria-hidden="true" /> {t("explore.searchSaved")}
        </span>
      ) : (
        <button
          type="button"
          onClick={handleSave}
          disabled={state.status === "busy"}
          className="inline-flex items-center gap-1 rounded-full border border-brand-text px-2.5 py-1 font-semibold text-brand-text transition hover:bg-brand-soft disabled:opacity-60"
        >
          {state.status === "busy"
            ? <Loader2 size={12} className="animate-spin" aria-hidden="true" />
            : <BellRing size={12} aria-hidden="true" />}
          {t("explore.saveSearch")}
        </button>
      )}
      {/* role=status: screen readers hear the result without losing their place */}
      <span role="status" className={state.status === "error" ? "text-danger-text" : "text-ink-muted"}>
        {state.message}
        {state.status === "saved" && (
          <> <Link to="/alerts" className="font-semibold text-brand-text hover:underline">{t("explore.manageAlerts")}</Link></>
        )}
      </span>
    </span>
  );
}
