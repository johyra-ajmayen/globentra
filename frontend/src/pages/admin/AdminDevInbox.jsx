import { useEffect, useState } from "react";
import { Inbox, RefreshCw } from "lucide-react";
import { api } from "../../lib/api";

const fmt = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });

// Shows the emails GLOBENTRA "sent" in MOCK email mode, so password reset and verification
// can be demonstrated without an email service. The server only allows this in mock mode
// and never in production, because these emails contain working links.
export default function AdminDevInbox() {
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, emails: [], error: "" });
  const [openId, setOpenId] = useState(null);
  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/admin/dev/emails")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, emails: data.emails, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, emails: [], error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Dev inbox</h1>
          <p className="text-sm text-ink-muted">
            Test mode: emails are not sent. They appear here instead (newest 50, cleared when the server restarts).
          </p>
        </div>
        <button onClick={() => setReloadKey((k) => k + 1)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-brand-soft">
          <RefreshCw size={14} aria-hidden="true" /> Refresh
        </button>
      </div>

      <p role="note" className="mb-4 rounded-lg border border-warm bg-warm/30 px-3 py-2 text-xs leading-5 text-ink">
        These emails contain working password-reset links. Only use this page for testing, and never share the links.
      </p>

      {loading && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-line" />)}</div>}

      {!loading && result.error && (
        <div role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{result.error}</div>
      )}

      {!loading && !result.error && result.emails.length === 0 && (
        <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
          <Inbox size={26} className="mx-auto text-brand-text" aria-hidden="true" />
          <p className="mt-2 font-medium text-ink">No emails yet</p>
          <p className="mt-1 text-sm text-ink-muted">Register a test account or use "Forgot password?" and the email will appear here.</p>
        </div>
      )}

      {!loading && result.emails.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {result.emails.map((email) => {
            const open = openId === email.id;
            return (
              <li key={email.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(open ? null : email.id)}
                  aria-expanded={open}
                  className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-page/60"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">{email.subject}</span>
                    <span className="block truncate text-xs text-ink-muted">To {email.to}</span>
                  </span>
                  <span className="text-xs tabular-nums text-ink-muted">{fmt(email.sentAt)}</span>
                </button>
                {open && (
                  // Plain text only (never rendered as HTML).
                  <pre className="whitespace-pre-wrap break-words border-t border-line bg-page px-4 py-3 font-sans text-sm leading-6 text-ink">{email.text}</pre>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
