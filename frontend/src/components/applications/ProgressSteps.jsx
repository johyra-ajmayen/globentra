import { Check } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

// The road of one application: Planning -> Preparing -> Submitted -> Interview -> Result.
// Done steps are filled, the current one is ringed. The last step shows the actual result
// (Offer / Not successful / Withdrawn) once there is one. Every step keeps its text label, so the
// meaning never depends on colour; screen readers hear "current step" on the right one.
const ROAD = ["planning", "preparing", "submitted", "interview"];
const FINAL = ["offer", "rejected", "withdrawn"];

export default function ProgressSteps({ status }) {
  const { t } = useLanguage();
  const finished = FINAL.includes(status);
  const current = finished ? ROAD.length : ROAD.indexOf(status);
  const steps = [...ROAD.map((key) => ({ key, label: t(`appStatus.${key}`) })), { key: "result", label: finished ? t(`appStatus.${status}`) : t("apps.step.result") }];
  const sad = status === "rejected" || status === "withdrawn";

  return (
    <ol aria-label={t("apps.progress")} className="mt-3 flex items-start">
      {steps.map((step, i) => {
        const done = i < current;
        const isCurrent = i === current;
        const dot = isCurrent && i === ROAD.length && sad
          ? "border-danger-text bg-danger-bg text-danger-text"
          : done || isCurrent
            ? "border-brand bg-brand text-white"
            : "border-line bg-surface text-ink-muted";
        return (
          <li key={step.key} className="relative flex min-w-0 flex-1 flex-col items-center text-center" aria-current={isCurrent ? "step" : undefined}>
            {/* The line towards the next step (filled once this step is done) */}
            {i < steps.length - 1 && (
              <span aria-hidden="true" className={`absolute left-1/2 top-2.5 h-0.5 w-full transition-colors duration-500 ${done ? "bg-brand" : "bg-line"}`} />
            )}
            <span aria-hidden="true" className={`relative z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 text-[10px] font-bold transition-all duration-300 ${dot} ${isCurrent ? "ring-4 ring-brand-soft" : ""}`}>
              {done ? <Check size={11} strokeWidth={3} /> : i + 1}
            </span>
            {/* Narrow screens: only the current step's name is shown (it may run wider than its column);
                the others keep their number, and their name for screen readers. */}
            <span className={`mt-1 text-[11px] leading-4 ${isCurrent ? "whitespace-nowrap font-semibold text-ink" : "sr-only text-ink-muted sm:not-sr-only sm:block sm:w-full sm:truncate sm:px-0.5"}`}>
              {step.label}
              {isCurrent && <span className="sr-only"> ({t("apps.currentStep")})</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
