import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CheckCircle2, Loader2, LockKeyhole } from "lucide-react";
import { api } from "../lib/api";
import RecoveryCard from "../components/RecoveryCard";

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

// Opened from the link in the reset email: /reset-password?token=...
export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError("Password must be at least 8 characters");
    if (password.length > 72) return setError("Password is too long (maximum 72 characters)");
    if (password !== confirm) return setError("The two passwords do not match");
    setSaving(true);
    try {
      const data = await api("/auth/reset-password", { method: "POST", body: { token, password } });
      setDone(data.message);
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  if (!/^[a-f0-9]{64}$/.test(token)) {
    return (
      <RecoveryCard icon={LockKeyhole} title="This link doesn't work" subtitle="The reset link is incomplete. Please open it again from your email, or ask for a new one.">
        <Link to="/forgot-password" className="block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover">Get a new link</Link>
      </RecoveryCard>
    );
  }

  if (done) {
    return (
      <RecoveryCard icon={CheckCircle2} title="Password changed" subtitle={done}>
        <p className="mb-5 text-sm text-ink-muted">For your safety, you've been signed out on every device.</p>
        <Link to="/login" className="block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover">Sign in</Link>
      </RecoveryCard>
    );
  }

  return (
    <RecoveryCard icon={LockKeyhole} title="Choose a new password" subtitle="Use at least 8 characters. A short sentence is easy to remember and hard to guess.">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="new-password" className="mb-1 block text-sm font-medium text-ink">New password</label>
          <div className="relative">
            <input id="new-password" type={show ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputClass} pr-14`} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-medium text-brand-text">
              {show ? "Hide" : "Show"}
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="confirm-password" className="mb-1 block text-sm font-medium text-ink">Repeat new password</label>
          <input id="confirm-password" type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
            {error}{" "}
            {/expired|invalid/i.test(error) && <Link to="/forgot-password" className="font-semibold underline">Get a new link</Link>}
          </p>
        )}
        <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          Change password
        </button>
      </form>
    </RecoveryCard>
  );
}
