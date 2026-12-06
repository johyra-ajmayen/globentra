import { FlaskConical } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

// "Demo payments" banner (Phase 0): shown on the payment pages whenever the server runs the
// simulated sandbox checkout, so nobody mistakes a demo payment for a real one.
// checkout: the "checkout" value the server sent ("simulated" = sandbox). Anything else -> nothing.
export default function DemoPaymentsBanner({ checkout, className = "" }) {
  const { t } = useLanguage();
  if (checkout !== "simulated") return null;
  return (
    <p role="note" className={`flex items-start gap-2 rounded-xl border border-warm bg-warm/30 px-4 py-3 text-sm text-ink ${className}`}>
      <FlaskConical size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>
        <strong>{t("demoPayments.title")}</strong> {t("demoPayments.text")}
      </span>
    </p>
  );
}
