import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Sparkles } from "lucide-react";
import { api } from "../lib/api";
import { useLanguage } from "../context/LanguageContext";
import StudyProfileForm from "../components/settings/StudyProfileForm";
import ServiceInterestsForm from "../components/settings/ServiceInterestsForm";

// The short, skippable steps right after sign-up:
//   1. "What do you need help with?" (any of the six services), which shapes the dashboard;
//   2. the study profile, ONLY for people who chose Study abroad (it powers recommendations).
// Saving or skipping go on to where the person was heading (location.state.from) or their
// dashboard. Skipping the study profile is remembered, so it is not asked again.
export default function WelcomePage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const from = useLocation().state?.from;
  const [step, setStep] = useState("services");
  const [skipping, setSkipping] = useState(false);
  const goOn = () => navigate(from ? `${from.pathname}${from.search || ""}` : "/dashboard", { replace: true });

  async function skip() {
    setSkipping(true);
    // Even if this fails, the person is not stuck here: the dashboard prompt remains.
    try { await api("/account/study-profile/skip", { method: "POST" }); } catch { /* go on anyway */ }
    goOn();
  }
  const skipButton = (
    <button type="button" onClick={skip} disabled={skipping}
      className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-brand-soft disabled:opacity-60">
      {t("welcome.skip")}
    </button>
  );

  const study = step === "study";
  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-brand-text">
        <Sparkles size={16} aria-hidden="true" /> {t(study ? "welcome.eyebrowStudy" : "welcome.eyebrow")}
      </p>
      <h1 className="mt-1 text-3xl font-semibold text-ink">{t(study ? "welcome.title" : "welcome.servicesTitle")}</h1>
      <p className="mt-2 text-sm text-ink-muted">{t(study ? "welcome.text" : "welcome.servicesText")}</p>
      <div className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        {study ? (
          <StudyProfileForm onSaved={goOn} submitLabel={t("welcome.save")} extraAction={skipButton} />
        ) : (
          <ServiceInterestsForm
            submitLabel={t("welcome.continue")}
            onSaved={(user) => (user.serviceInterests.includes("study") ? setStep("study") : skip())}
            extraAction={skipButton}
          />
        )}
      </div>
    </div>
  );
}
