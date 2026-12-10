import { useState } from "react";
import { Link, useLocation } from "react-router";
import { CheckCircle2, Loader2, X } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { clickedOn, forgetApplyClick as forget } from "../lib/applyClick";

// "Did you apply?" (Phase 4). Students apply on the provider's official site, so after they
// click Apply we ask, once, whether they did. "Yes" puts the opportunity in My Applications as
// Submitted (or moves an application they already track to Submitted).
// The question is remembered for this browser tab (lib/applyClick.js).

const BEFORE_SUBMITTED = ["planning", "preparing"];

// show: the parent's "Apply was just clicked" flag (give it key={clicks} so each click asks again).
// onTracked: refresh the Track button.
export default function AppliedPrompt({ opportunity, show, onTracked }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const [state, setState] = useState({ busy: false, error: "", done: "" }); // done: "submitted" | <later status>
  const [closed, setClosed] = useState(false);

  if (closed || (!show && !clickedOn(opportunity._id))) return null;

  const close = () => { forget(); setClosed(true); };

  async function markApplied() {
    setState({ busy: true, error: "", done: "" });
    try {
      const { applications } = await api(`/applications?opportunity=${opportunity._id}`);
      const existing = applications[0];
      if (!existing) {
        await api("/applications", { method: "POST", body: { opportunityId: opportunity._id, status: "submitted" } });
      } else if (BEFORE_SUBMITTED.includes(existing.status)) {
        await api(`/applications/${existing._id}`, { method: "PATCH", body: { status: "submitted" } });
      }
      forget();
      onTracked();
      const done = !existing || BEFORE_SUBMITTED.includes(existing.status) ? "submitted" : existing.status;
      setState({ busy: false, error: "", done });
    } catch (err) {
      setState({ busy: false, error: err.message, done: "" });
    }
  }

  return (
    <section
      aria-labelledby="applied-question"
      className="fixed bottom-24 left-4 right-20 z-40 rounded-2xl border border-line bg-surface p-4 shadow-xl sm:right-auto sm:w-96 lg:bottom-6 lg:left-6"
    >
      <button type="button" onClick={close} aria-label={t("applied.close")} className="absolute right-2 top-2 rounded-lg p-1.5 text-ink-muted hover:bg-brand-soft hover:text-ink">
        <X size={16} aria-hidden="true" />
      </button>
      <div aria-live="polite">
        {state.done ? (
          <>
            <p id="applied-question" className="flex items-start gap-2 pr-6 text-sm font-semibold text-ink">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
              {state.done === "submitted" ? t("applied.done") : t("applied.already", { status: t(`appStatus.${state.done}`) })}
            </p>
            <Link to="/applications" className="mt-3 inline-flex rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand-hover">
              {t("applied.open")}
            </Link>
          </>
        ) : (
          <>
            <p id="applied-question" className="pr-6 text-sm font-semibold text-ink">{t("applied.question", { title: opportunity.title })}</p>
            <p className="mt-1 text-xs leading-5 text-ink-muted">{t("applied.hint")}</p>
            {state.error && <p role="alert" className="mt-2 rounded-lg bg-danger-bg px-3 py-2 text-xs text-danger-text">{state.error}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {user ? (
                <button type="button" onClick={markApplied} disabled={state.busy} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
                  {state.busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
                  {t("applied.yes")}
                </button>
              ) : (
                // The question stays remembered, so it is asked again after signing in.
                <Link to="/login" state={{ from: location }} className="inline-flex rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand-hover">
                  {t("applied.signIn")}
                </Link>
              )}
              <button type="button" onClick={close} className="rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink hover:bg-brand-soft">
                {t("applied.notYet")}
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
