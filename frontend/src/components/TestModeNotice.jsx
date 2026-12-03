import { FlaskConical } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

// Shown wherever payments appear while the platform runs in SANDBOX (test) mode,
// so nobody mistakes a demo payment for a real one.
// gateway: true when payments go through SSLCommerz's test store (real page, test money).
export default function TestModeNotice({ className = "", gateway = false }) {
  const { t } = useLanguage();
  return (
    <p role="note" className={`flex items-start gap-2 rounded-xl border border-warm bg-warm/30 px-4 py-3 text-sm text-ink ${className}`}>
      <FlaskConical size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>
        <strong>{t("testMode.title")}</strong> {t(gateway ? "testMode.gatewayText" : "testMode.text")}
      </span>
    </p>
  );
}
