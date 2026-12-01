import { FlaskConical } from "lucide-react";

// Shown wherever payments appear while the platform runs in SANDBOX (test) mode,
// so nobody mistakes a demo payment for a real one.
export default function TestModeNotice({ className = "" }) {
  return (
    <p role="note" className={`flex items-start gap-2 rounded-xl border border-warm bg-warm/30 px-4 py-3 text-sm text-ink ${className}`}>
      <FlaskConical size={17} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>
        <strong>Test mode.</strong> Payments are simulated for demonstration. No real money is charged, and you will
        never be asked for card details.
      </span>
    </p>
  );
}
