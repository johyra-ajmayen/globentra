import { useState } from "react";
import { CalendarX2, PartyPopper } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

// A gentle question when the application's situation suggests the next status:
// - the deadline has passed while it is still being prepared -> "Did you apply?"
// - everything on the checklist is ready -> "Have you sent it?"
// The student answers with one tap (or ignores it); nothing changes without their answer.
export default function NextStepPrompt({ application, busy, onAnswer }) {
  const { t } = useLanguage();
  const [now] = useState(() => Date.now()); // read once when shown (rendering stays pure)
  if (!["planning", "preparing"].includes(application.status)) return null;

  const checklist = application.checklist || [];
  const passed = application.deadline && new Date(application.deadline).getTime() < now;
  const allReady = checklist.length > 0 && checklist.every((item) => item.done);
  if (!passed && !allReady) return null;

  const button = "rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60";
  return (
    <div className="animate-pop-in mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-brand-soft/60 px-3 py-2.5 text-sm text-ink">
      {passed ? <CalendarX2 size={17} className="shrink-0 text-brand-text" aria-hidden="true" /> : <PartyPopper size={17} className="shrink-0 text-brand-text" aria-hidden="true" />}
      <p className="min-w-0 flex-1 basis-56">{passed ? t("apps.prompt.passed") : t("apps.prompt.ready")}</p>
      <span className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => onAnswer("submitted")} className={`${button} bg-brand text-white hover:bg-brand-hover`}>
          {passed ? t("apps.prompt.yesApplied") : t("apps.prompt.markSubmitted")}
        </button>
        {passed && (
          <button type="button" disabled={busy} onClick={() => onAnswer("withdrawn")} className={`${button} border border-line bg-surface text-ink hover:bg-page`}>
            {t("apps.prompt.notApplied")}
          </button>
        )}
      </span>
    </div>
  );
}
