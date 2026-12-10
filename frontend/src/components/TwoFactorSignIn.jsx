import { useState } from "react";
import { KeyRound, Loader2, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

// The second sign-in step (feature 2): after the password, the 6-digit code from the authenticator
// app, or one of the recovery codes. onDone(user, recoveryCodesLeft) finishes the sign-in.
export default function TwoFactorSignIn({ challenge, onDone, onCancel }) {
  const { verifyTwoFactor } = useAuth();
  const { t } = useLanguage();
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [trustDevice, setTrustDevice] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await verifyTwoFactor(challenge, code.trim(), trustDevice);
      onDone(result.user, result.recoveryCodesLeft);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div>
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
        {useRecovery ? <KeyRound size={20} aria-hidden="true" /> : <ShieldCheck size={20} aria-hidden="true" />}
      </span>
      <h1 className="mt-3 text-2xl font-semibold text-ink">{t("tf.title")}</h1>
      <p className="mb-4 mt-1 text-sm text-ink-muted">{useRecovery ? t("tf.recoveryText") : t("tf.text")}</p>

      <form onSubmit={submit} className="space-y-3">
        <div>
          <label htmlFor="tf-code" className="mb-1 block text-sm font-medium text-ink">{useRecovery ? t("tf.recoveryLabel") : t("tf.codeLabel")}</label>
          <input
            id="tf-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="one-time-code"
            inputMode={useRecovery ? "text" : "numeric"}
            maxLength={useRecovery ? 11 : 6}
            placeholder={useRecovery ? "XXXXX-XXXXX" : "123456"}
            autoFocus
            className="w-full rounded-lg border border-line bg-page px-3 py-2.5 text-center font-mono text-lg tracking-[0.3em] text-ink focus:outline-none focus:ring-2 focus:ring-brand/40"
          />
        </div>
        {/* Skip the code on this browser for 30 days (ends on a password change). */}
        <label className="flex min-h-10 cursor-pointer items-start gap-2 text-sm text-ink">
          <input type="checkbox" checked={trustDevice} onChange={(e) => setTrustDevice(e.target.checked)} aria-describedby="tf-trust-hint" className="mt-0.5 h-4 w-4 accent-brand" />
          <span>
            {t("tf.trust")}
            <span id="tf-trust-hint" className="block text-xs text-ink-muted">{t("tf.trustHint")}</span>
          </span>
        </label>
        {error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
        <button type="submit" disabled={busy || code.trim().length < 6}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60">
          {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />} {t("tf.verify")}
        </button>
      </form>

      <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm">
        <button type="button" onClick={() => { setUseRecovery((r) => !r); setCode(""); setError(""); }} className="font-medium text-brand-text hover:underline">
          {useRecovery ? t("tf.useApp") : t("tf.useRecovery")}
        </button>
        <button type="button" onClick={onCancel} className="text-ink-muted hover:text-brand-text hover:underline">{t("tf.startAgain")}</button>
      </div>
    </div>
  );
}
