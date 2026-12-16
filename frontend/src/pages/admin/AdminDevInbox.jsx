import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, FlaskConical, Inbox, Loader2, MessageSquareText, RefreshCw, Send, XCircle } from "lucide-react";
import { api } from "../../lib/api";

const fmt = (iso) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });

// Admin -> Email: how GLOBENTRA sends email (Gmail, or test mode), a "send me a test email" button,
// with Gmail the list of emails really sent since the server started, and in TEST mode only, the dev inbox: the emails GLOBENTRA "sent" without sending them, so password
// reset and verification can be demonstrated without an email service. The server only allows
// the inbox in test mode and never in production, because these emails contain working links.
export default function AdminDevInbox() {
  const [status, setStatus] = useState(null);
  const [statusError, setStatusError] = useState("");
  const [statusKey, setStatusKey] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, emails: [], error: "" });
  const [openId, setOpenId] = useState(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState({ tone: "", text: "" });

  useEffect(() => {
    let ignore = false;
    api("/admin/email/status")
      .then((data) => { if (!ignore) setStatus(data); })
      .then(() => { if (!ignore) setStatusError(""); })
      .catch((err) => { if (!ignore) setStatusError(err.message); });
    return () => { ignore = true; };
  }, [statusKey]);

  const showInbox = Boolean(status?.devInbox);
  useEffect(() => {
    if (!showInbox) return undefined;
    let ignore = false;
    api("/admin/dev/emails")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, emails: data.emails, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, emails: [], error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey, showInbox]);
  const loading = result.key !== reloadKey;

  async function sendTest() {
    setTesting(true);
    setTestResult({ tone: "", text: "" });
    try {
      const data = await api("/admin/email/test", { method: "POST" });
      setTestResult({ tone: "success", text: data.message });
      if (showInbox) setReloadKey((k) => k + 1);
    } catch (err) {
      setTestResult({ tone: "error", text: err.message });
    }
    setTesting(false);
    setStatusKey((k) => k + 1); // the "Recently sent" list now includes it
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-ink">Email</h1>
      <p className="mb-4 text-sm text-ink-muted">Account emails (verification, password reset) and notifications (reviews, payments, reminders).</p>

      {statusError && <div role="alert" className="mb-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{statusError}</div>}
      {!status && !statusError && <div className="mb-4 h-28 animate-pulse rounded-xl bg-line" aria-busy="true" />}

      {status && (
        <section aria-labelledby="email-status" className="mb-6 rounded-xl border border-line bg-surface p-5">
          <h2 id="email-status" className="flex items-center gap-2 font-sans text-base font-semibold text-ink">
            {status.real ? <CheckCircle2 size={18} className="text-brand-text" aria-hidden="true" /> : <FlaskConical size={18} className="text-ink-muted" aria-hidden="true" />}
            {status.real ? `Real emails are sent through ${status.providerName || "your email service"}` : "Emails are not being sent yet"}
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-ink-muted">
            {status.real
              ? <>From <strong className="text-ink">{status.from.name} &lt;{status.from.email}&gt;</strong>. Replies go to the email in Site &amp; contact info. Every email sent is also in the &quot;Sent&quot; folder of that Gmail account{status.dailyLimit ? <>, which can send about {status.dailyLimit} emails a day</> : null}.</>
              : <>Emails are kept in the list below instead. To send real emails, connect a Gmail account: step 9 of docs/DEPLOYMENT.md.</>}
          </p>
          {status.retiredProvider && (
            <p role="alert" className="mt-3 flex gap-2 rounded-lg border border-warm bg-warm/30 px-3 py-2 text-sm leading-6 text-ink">
              <AlertTriangle size={16} className="mt-1 shrink-0" aria-hidden="true" />
              <span>The server is still set to EMAIL_PROVIDER={status.retiredProvider}, which GLOBENTRA no longer uses, so no emails are being sent. Set EMAIL_PROVIDER=gmail in Render (step 9 of docs/DEPLOYMENT.md).</span>
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" onClick={sendTest} disabled={testing}
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
              {testing ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />} Send me a test email
            </button>
            <span className="text-xs text-ink-muted">To {status.adminEmail}</span>
          </div>
          {testResult.text && (
            <p role={testResult.tone === "error" ? "alert" : "status"}
              className={`mt-3 rounded-lg px-3 py-2 text-sm ${testResult.tone === "error" ? "bg-danger-bg text-danger-text" : "bg-brand-soft text-brand-text"}`}>
              {testResult.text}
            </p>
          )}
        </section>
      )}

      {status && !status.real && !showInbox && (
        <p className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink-muted">
          The test inbox is off on this server (production). Connect a Gmail account to send real emails.
        </p>
      )}

      {status?.real && <RecentlySent emails={status.recent || []} onRefresh={() => setStatusKey((k) => k + 1)} />}

      {showInbox && (
        <section aria-labelledby="dev-inbox">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="dev-inbox" className="font-sans text-base font-semibold text-ink">Test inbox</h2>
              <p className="text-sm text-ink-muted">Newest 50 emails, cleared when the server restarts.</p>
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
        </section>
      )}

      {status?.smsInbox && <SmsInbox />}
    </div>
  );
}

// The real emails sent since the server started (newest 50): to, subject, type, time, and whether
// Gmail accepted it (or its reason). Never the email text. Shows a teacher that emails really leave
// the live site: e.g. reset a password, press Refresh, and the email appears here and in the inbox.
function RecentlySent({ emails, onRefresh }) {
  return (
    <section aria-labelledby="recently-sent" className="mb-6">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="recently-sent" className="font-sans text-base font-semibold text-ink">Recently sent</h2>
          <p className="text-sm text-ink-muted">Emails sent since the server last started (newest 50). The email text is not kept here.</p>
        </div>
        <button type="button" onClick={onRefresh} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-brand-soft">
          <RefreshCw size={14} aria-hidden="true" /> Refresh
        </button>
      </div>
      {emails.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface p-6 text-center text-sm text-ink-muted">
          No emails sent since the server started. Send yourself a test email, or use &quot;Forgot password?&quot; with a real address.
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {emails.map((e) => (
            <li key={e.id} className="flex gap-3 px-4 py-3">
              {e.ok
                ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-brand-text" aria-label="Sent" />
                : <XCircle size={16} className="mt-0.5 shrink-0 text-danger-text" aria-label="Not sent" />}
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap justify-between gap-2">
                  <span className="min-w-0 truncate text-sm font-medium text-ink">{e.subject}</span>
                  <span className="text-xs tabular-nums text-ink-muted">{fmt(e.at)}</span>
                </p>
                <p className="truncate text-xs text-ink-muted">To {e.to}{e.type ? <> · {e.type}</> : null}</p>
                {!e.ok && e.error && <p className="mt-1 break-words text-xs text-danger-text">{e.error}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Text messages "sent" in mock SMS mode (admin phone codes). Same rule as the email inbox: only in
// test mode, never in production, because the codes in them work.
function SmsInbox() {
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, messages: [], error: "" });
  useEffect(() => {
    let ignore = false;
    api("/admin/dev/sms")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, messages: data.messages, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, messages: [], error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);
  const loading = result.key !== reloadKey;

  return (
    <section aria-labelledby="sms-inbox" className="mt-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="sms-inbox" className="font-sans text-base font-semibold text-ink">SMS test inbox</h2>
          <p className="text-sm text-ink-muted">Codes for the admin phone. No real text messages are sent yet; newest 50, cleared on restart.</p>
        </div>
        <button onClick={() => setReloadKey((k) => k + 1)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-brand-soft">
          <RefreshCw size={14} aria-hidden="true" /> Refresh
        </button>
      </div>
      {loading && <div className="h-14 animate-pulse rounded-lg bg-line" />}
      {!loading && result.error && <div role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{result.error}</div>}
      {!loading && !result.error && result.messages.length === 0 && (
        <p className="rounded-xl border border-dashed border-line bg-surface p-6 text-center text-sm text-ink-muted">
          No text messages yet. Add your phone in Settings and the code will appear here.
        </p>
      )}
      {!loading && result.messages.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {result.messages.map((m) => (
            <li key={m.id} className="flex gap-3 px-4 py-3">
              <MessageSquareText size={16} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap justify-between gap-2 text-xs text-ink-muted"><span>To {m.to}</span><span className="tabular-nums">{fmt(m.sentAt)}</span></p>
                <p className="mt-1 break-words text-sm text-ink">{m.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
