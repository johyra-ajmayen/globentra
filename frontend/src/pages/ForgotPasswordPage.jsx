import { useEffect, useState } from "react";
import { Link } from "react-router";
import { KeyRound, Loader2, MailCheck } from "lucide-react";
import { api } from "../lib/api";
import RecoveryCard from "../components/RecoveryCard";

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentMessage, setSentMessage] = useState("");
  const [testMode, setTestMode] = useState(false);

  useEffect(() => {
    api("/auth/email-status").then((s) => setTestMode(s.mode === "mock")).catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!email.includes("@")) return setError("Please enter a valid email");
    setSending(true);
    try {
      const data = await api("/auth/forgot-password", { method: "POST", body: { email: email.trim() } });
      setSentMessage(data.message);
    } catch (err) {
      setError(err.message);
    }
    setSending(false);
  }

  if (sentMessage) {
    return (
      <RecoveryCard icon={MailCheck} title="Check your email" subtitle={sentMessage}>
        {testMode && (
          <p role="note" className="mb-4 rounded-lg border border-warm bg-warm/30 px-3 py-2 text-xs leading-5 text-ink">
            Test mode: emails are not really sent. A GLOBENTRA admin can open it in Admin → Dev inbox.
          </p>
        )}
        <p className="text-sm text-ink-muted">
          No email? Check your spam folder, or{" "}
          <button type="button" onClick={() => setSentMessage("")} className="font-semibold text-brand-text hover:underline">try again</button>.
        </p>
        <Link to="/login" className="mt-6 block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover">
          Back to sign in
        </Link>
      </RecoveryCard>
    );
  }

  return (
    <RecoveryCard icon={KeyRound} title="Forgot your password?" subtitle="Enter the email you signed up with and we'll send you a link to choose a new password.">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="forgot-email" className="mb-1 block text-sm font-medium text-ink">Email</label>
          <input id="forgot-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="you@example.com" />
        </div>
        {error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
        <button type="submit" disabled={sending} className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {sending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          Send reset link
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-ink-muted">
        Remembered it? <Link to="/login" className="font-semibold text-brand-text hover:underline">Sign in</Link>
      </p>
    </RecoveryCard>
  );
}
