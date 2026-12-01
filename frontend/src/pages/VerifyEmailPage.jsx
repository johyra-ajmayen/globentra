import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CheckCircle2, Loader2, MailWarning } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import RecoveryCard from "../components/RecoveryCard";

// Opened from the link in the verification email: /verify-email?token=...
// It confirms the address automatically as soon as the page opens.
export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const validToken = /^[a-f0-9]{64}$/.test(token);
  const { user, updateUser } = useAuth();
  const [state, setState] = useState({ status: validToken ? "working" : "error", message: validToken ? "" : "This verification link is incomplete." });
  const started = useRef(false); // the link works once, so never send it twice (e.g. React dev double-run)

  useEffect(() => {
    if (!validToken || started.current) return;
    started.current = true;
    api("/auth/verify-email", { method: "POST", body: { token } })
      .then((data) => setState({ status: "done", message: data.message, email: data.user?.email }))
      .catch((err) => setState({ status: "error", message: err.message }));
  }, [token, validToken]);

  // If the verified address belongs to the signed-in person, show it as verified everywhere at once.
  // (Separate step, because after a page reload the signed-in user may only load a moment later.)
  useEffect(() => {
    if (state.status === "done" && user && !user.emailVerified && state.email === user.email) {
      updateUser({ ...user, emailVerified: true });
    }
  }, [state, user, updateUser]);

  if (state.status === "working") {
    return (
      <RecoveryCard icon={Loader2} title="Verifying your email…">
        <p className="text-sm text-ink-muted" role="status">One moment, please.</p>
      </RecoveryCard>
    );
  }

  if (state.status === "done") {
    return (
      <RecoveryCard icon={CheckCircle2} title="Email verified" subtitle={state.message}>
        <Link to={user ? "/dashboard" : "/login"} className="block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover">
          {user ? "Go to my dashboard" : "Sign in"}
        </Link>
      </RecoveryCard>
    );
  }

  return (
    <RecoveryCard icon={MailWarning} title="We couldn't verify your email" subtitle={state.message}>
      <p className="mb-5 text-sm text-ink-muted">
        Links work for 24 hours and only once. Sign in and use "Send a new link" on your dashboard or settings page.
      </p>
      <Link to={user ? "/settings" : "/login"} className="block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover">
        {user ? "Open settings" : "Sign in"}
      </Link>
    </RecoveryCard>
  );
}
