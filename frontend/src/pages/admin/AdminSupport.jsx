import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { ArrowLeft, Lock, LockOpen, Mail, Paperclip, Send } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import { ATTACHMENT_ACCEPT, attachmentProblem, fileSizeLabel, openAttachment, sendForm } from "../../lib/support";
import { timeAgo } from "../../lib/notificationIcons";

// Admin -> Support tickets (Phase 5). Students open tickets from their account; the team answers
// here. A reply reaches the student by notification and email, signed "GLOBENTRA team".
// "Waiting for us" lists the tickets waiting longest first.

const VIEWS = [
  { id: "open", label: "Waiting for us" },
  { id: "answered", label: "Answered" },
  { id: "closed", label: "Closed" },
  { id: "all", label: "All" },
];
const CATEGORY = {
  account: "Account and sign-in", payment: "Payments and orders", documents: "Document Studio",
  consultation: "Consultations", technical: "Something isn't working", other: "Something else",
};
const STATUS = { open: ["warm", "Waiting for us"], answered: ["brand", "Answered"], closed: ["muted", "Closed"] };
const FILE_ERRORS = { "support.fileType": "Only pictures (JPG, PNG, WebP) and PDF files can be attached.", "support.fileSize": "The file is too large (max 5 MB)." };
const when = (d) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" });

function Attachment({ ticketId, message }) {
  const [error, setError] = useState("");
  if (!message.attachment) return null;
  return (
    <span className="mt-2 block">
      <button type="button" onClick={() => openAttachment(ticketId, message._id).catch((err) => setError(err.message))}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-brand-text">
        <Paperclip size={14} aria-hidden="true" /> {message.attachment.fileName} ({fileSizeLabel(message.attachment.fileSize)})
      </button>
      {error && <span role="alert" className="ml-2 text-xs text-danger-text">{error}</span>}
    </span>
  );
}

function TicketDetail({ id, onBack, onChanged }) {
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0); // resets the file input after sending
  const [state, setState] = useState({ busy: false, error: "", done: "" });

  useEffect(() => {
    let ignore = false;
    api(`/admin/support/${id}`)
      .then((d) => { if (!ignore) setTicket(d.ticket); })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [id]);

  async function send(close) {
    const problem = attachmentProblem(file);
    if (problem) return setState({ busy: false, error: FILE_ERRORS[problem], done: "" });
    setState({ busy: true, error: "", done: "" });
    try {
      const d = await sendForm(`/admin/support/${id}/messages`, { body, close: close ? "true" : "false" }, file);
      setTicket(d.ticket);
      setBody(""); setFile(null); setFileKey((k) => k + 1);
      setState({ busy: false, error: "", done: close ? "Reply sent and ticket closed. The student was emailed." : "Reply sent. The student was emailed." });
      onChanged();
    } catch (err) {
      setState({ busy: false, error: err.message, done: "" });
    }
  }

  async function setStatus(status) {
    setState({ busy: true, error: "", done: "" });
    try {
      const d = await api(`/admin/support/${id}`, { method: "PATCH", body: { status } });
      setTicket(d.ticket);
      setState({ busy: false, error: "", done: status === "closed" ? "Ticket closed. The student was told." : "Ticket reopened." });
      onChanged();
    } catch (err) {
      setState({ busy: false, error: err.message, done: "" });
    }
  }

  if (error) return <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>;
  if (!ticket) return <div className="h-64 animate-pulse rounded-xl bg-line" aria-busy="true" />;
  const [tone, label] = STATUS[ticket.status];

  return (
    <section aria-labelledby="ticket-title" className="rounded-xl border border-line bg-surface p-4">
      <button type="button" onClick={onBack} className="mb-2 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-brand-text hover:underline lg:hidden">
        <ArrowLeft size={15} aria-hidden="true" /> All tickets
      </button>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 id="ticket-title" className="font-sans text-lg font-semibold text-ink">#{ticket.number} · {ticket.subject}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <Badge tone={tone}>{label}</Badge> {CATEGORY[ticket.category]} · opened {when(ticket.createdAt)}
          </p>
          {ticket.user ? (
            <p className="mt-1 text-sm text-ink">
              {ticket.user.fullName} · <a href={`mailto:${ticket.user.email}`} className="inline-flex items-center gap-1 text-brand-text hover:underline"><Mail size={13} aria-hidden="true" />{ticket.user.email}</a>
            </p>
          ) : <p className="mt-1 text-sm text-ink-muted">Account deleted</p>}
          {ticket.link?.kind && (
            <p className="mt-1 text-xs text-ink-muted">About {ticket.link.kind === "order" ? "order" : "document request"}: <span className="font-medium text-ink">{ticket.link.label}</span></p>
          )}
        </div>
        <button type="button" disabled={state.busy} onClick={() => setStatus(ticket.status === "closed" ? "open" : "closed")}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium text-ink hover:border-brand-text disabled:opacity-50">
          {ticket.status === "closed" ? <LockOpen size={15} aria-hidden="true" /> : <Lock size={15} aria-hidden="true" />}
          {ticket.status === "closed" ? "Reopen" : "Close ticket"}
        </button>
      </div>

      <ol className="mt-4 space-y-3" aria-label="Conversation">
        {ticket.messages.map((m) => (
          <li key={m._id} className={`rounded-xl px-4 py-3 ${m.from === "team" ? "ml-6 bg-brand-soft" : "mr-6 border border-line bg-page"}`}>
            <p className="text-xs font-semibold text-ink">
              {m.from === "team" ? `${m.authorName || "Team"} (team)` : m.authorName || "Student"}
              <span className="ml-2 font-normal text-ink-muted">{when(m.createdAt)}</span>
            </p>
            <p className="mt-1 whitespace-pre-line break-words text-sm text-ink">{m.body}</p>
            <Attachment ticketId={ticket._id} message={m} />
          </li>
        ))}
      </ol>

      {state.done && <p role="status" className="mt-4 rounded-lg bg-brand-soft px-3 py-2 text-sm text-ink">{state.done}</p>}
      {state.error && <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}

      <form onSubmit={(e) => { e.preventDefault(); send(false); }} className="mt-4 border-t border-line pt-4">
        <label htmlFor="admin-reply" className="text-sm font-medium text-ink">Reply to the student</label>
        <textarea id="admin-reply" rows={4} maxLength={4000} required value={body} onChange={(e) => setBody(e.target.value)}
          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink" />
        <label className="mt-2 block text-xs font-medium text-ink">Attach a picture or PDF (optional, max 5 MB)
          <input key={fileKey} type="file" accept={ATTACHMENT_ACCEPT} onChange={(e) => setFile(e.target.files?.[0] || null)} className="mt-1 block w-full text-xs text-ink-muted file:mr-3 file:min-h-10 file:rounded-lg file:border file:border-line file:bg-surface file:px-3 file:text-ink" />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" disabled={state.busy || !body.trim()} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
            <Send size={15} aria-hidden="true" /> {state.busy ? "Sending…" : "Send reply"}
          </button>
          <button type="button" disabled={state.busy || !body.trim()} onClick={() => send(true)} className="min-h-10 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-brand-text disabled:opacity-60">
            Send and close
          </button>
        </div>
      </form>
    </section>
  );
}

export default function AdminSupport() {
  const [params, setParams] = useSearchParams();
  const selected = params.get("ticket") || "";
  const [view, setView] = useState("open");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loadKey, setLoadKey] = useState(0);
  const reload = () => setLoadKey((k) => k + 1);

  useEffect(() => {
    let ignore = false;
    api(`/admin/support?view=${view}`)
      .then((d) => { if (!ignore) { setData(d); setError(""); } })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [view, loadKey]);

  const select = (id) => setParams(id ? { ticket: id } : {});
  const tickets = data?.tickets || [];
  const counts = data?.counts;

  return (
    <div>
      <h1 className="text-2xl font-semibold text-ink">Support tickets</h1>
      <p className="mb-4 text-sm text-ink-muted">Questions students sent from their account. Your replies reach them by notification and email.</p>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className={selected ? "hidden lg:block" : ""}>
          <div role="group" aria-label="Show" className="mb-3 flex flex-wrap gap-2">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}
                className={`min-h-10 rounded-full border px-3 text-sm font-medium transition ${view === v.id ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink hover:border-brand-text"}`}>
                {v.label}{counts && v.id !== "all" && <span className="ml-1 tabular-nums">({counts[v.id]})</span>}
              </button>
            ))}
          </div>
          {error && (
            <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
              <span>{error}</span><button onClick={reload} className="font-semibold underline">Try again</button>
            </div>
          )}
          {!data && !error && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-line" />)}</div>}
          {data && tickets.length === 0 && (
            <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
              <p className="font-medium text-ink">{view === "open" ? "Nothing waiting for you" : "No tickets here"}</p>
              <p className="mt-1 text-sm text-ink-muted">New tickets appear here, and you get a notification for each one.</p>
            </div>
          )}
          {tickets.length > 0 && (
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {tickets.map((t) => {
                const [tone, label] = STATUS[t.status];
                return (
                  <li key={t._id}>
                    <button type="button" onClick={() => select(t._id)} aria-current={selected === t._id ? "true" : undefined}
                      className={`block w-full px-4 py-3 text-left hover:bg-brand-soft ${selected === t._id ? "bg-brand-soft" : ""}`}>
                      <span className="flex items-start justify-between gap-2">
                        <span className="min-w-0 text-sm font-semibold text-ink">#{t.number} · {t.subject}</span>
                        <span className="shrink-0 text-xs text-ink-muted">{timeAgo(t.lastMessageAt)}</span>
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                        {view === "all" && <Badge tone={tone}>{label}</Badge>}
                        {t.user?.fullName || "Account deleted"} · {CATEGORY[t.category]} · {t.messageCount} message{t.messageCount === 1 ? "" : "s"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className={selected ? "" : "hidden lg:block"}>
          {selected ? (
            <TicketDetail key={selected} id={selected} onBack={() => select("")} onChanged={reload} />
          ) : (
            <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center text-sm text-ink-muted">Choose a ticket to read and answer it.</div>
          )}
        </div>
      </div>
    </div>
  );
}
