import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { ArrowLeft, BookOpen, CheckCircle2, LifeBuoy, MessageSquare, Paperclip, Plus, Send, Sparkles, UserRound, Video } from "lucide-react";
import { api } from "../lib/api";
import { useLanguage } from "../context/LanguageContext";
import Badge from "../components/Badge";
import { ATTACHMENT_ACCEPT, TICKET_CATEGORIES, attachmentProblem, fileSizeLabel, openAttachment, sendForm } from "../lib/support";
import { timeAgo } from "../lib/notificationIcons";

// Help & support (Phase 5): a signed-in student's support tickets.
//   /support         - my tickets
//   /support/new     - open a ticket (?category=payment&order=<id> prefills it, e.g. from an order)
//   /support/:id     - one ticket's conversation; reply, or say the problem is solved
// The team answers in Admin -> Support tickets; the student gets a notification and an email.

const STATUS_TONE = { open: "warm", answered: "brand", closed: "muted" };
const EDGE = { open: "border-l-warm", answered: "border-l-brand", closed: "border-l-line" };

function useWhen() {
  const { lang } = useLanguage();
  return (d) => new Date(d).toLocaleString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" });
}

// A file input with its own check, shared by the new-ticket form and the reply form.
function FileField({ id, file, onChange, resetKey }) {
  const { t } = useLanguage();
  return (
    <div className="mt-3">
      <label htmlFor={id} className="text-sm font-medium text-ink">{t("support.file")}</label>
      <input key={resetKey} id={id} type="file" accept={ATTACHMENT_ACCEPT} onChange={(e) => onChange(e.target.files?.[0] || null)}
        className="mt-1 block w-full text-sm text-ink-muted file:mr-3 file:min-h-10 file:rounded-lg file:border file:border-line file:bg-surface file:px-3 file:text-ink" />
      {file && !attachmentProblem(file) && <p className="mt-1 text-xs text-ink-muted">{file.name} ({fileSizeLabel(file.size)})</p>}
    </div>
  );
}

function TicketList() {
  const { t, n, lang } = useLanguage();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loadKey, setLoadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    api("/support/tickets")
      .then((d) => { if (!ignore) { setData(d); setError(""); } })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [loadKey]);

  const tickets = data?.tickets || [];
  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-sans text-lg font-semibold text-ink">{t("support.mine")}</h2>
        <Link to="/support/new" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
          <Plus size={16} aria-hidden="true" /> {t("support.new")}
        </Link>
      </div>
      {error && (
        <div role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{error}</span><button onClick={() => setLoadKey((k) => k + 1)} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}
      {!data && !error && <div className="mt-4 space-y-2">{[0, 1].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-line" />)}</div>}
      {data && tickets.length === 0 && (
        <div className="animate-fade-in mt-4 rounded-2xl border border-line bg-surface p-6 text-center sm:p-10">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
            <LifeBuoy size={26} aria-hidden="true" />
          </span>
          <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-ink-muted">{t("support.empty")}</p>
        </div>
      )}
      {tickets.length > 0 && (
        <ul className="animate-fade-in mt-4 space-y-3">
          {tickets.map((tk) => (
            <li key={tk._id}>
              <Link to={`/support/${tk._id}`} className={`flex items-start gap-3 rounded-2xl border border-line border-l-4 bg-surface p-4 shadow-sm transition hover:border-brand-text ${EDGE[tk.status] || "border-l-line"}`}>
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                  <MessageSquare size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-start justify-between gap-2">
                    <span className="min-w-0 font-medium text-ink">{tk.subject}</span>
                    <Badge tone={STATUS_TONE[tk.status]}>{t(`support.status.${tk.status}`)}</Badge>
                  </span>
                  <span className="mt-1 block text-xs text-ink-muted">
                    {t("support.ticketNo", { number: n(tk.number, { useGrouping: false }) })} · {t(`support.category.${tk.category}`)} · {t("support.updated", { when: timeAgo(tk.lastMessageAt, { t, n, lang }) })}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <OtherHelp />
    </>
  );
}

// Other ways to get help, under the tickets.
function OtherHelp() {
  const { t } = useLanguage();
  const ways = [
    { to: "/guidance", icon: BookOpen, title: t("support.wayFaqTitle"), text: t("support.wayFaq") },
    { to: "/consultations", icon: Video, title: t("consult.title"), text: t("support.wayConsult") },
    { to: "/assistant", icon: Sparkles, title: t("nav.ai"), text: t("support.wayAssistant") },
  ];
  return (
    <section aria-labelledby="other-help" className="mt-8">
      <h2 id="other-help" className="font-sans text-lg font-semibold text-ink">{t("support.waysTitle")}</h2>
      <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {ways.map(({ to, icon: Icon, title, text }) => (
          <li key={to}>
            <Link to={to} className="flex h-full flex-col gap-2 rounded-2xl border border-line bg-surface p-4 transition hover:border-brand-text hover:bg-brand-soft">
              <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand-text"><Icon size={17} /></span>
              <span className="text-sm font-semibold text-ink">{title}</span>
              <span className="text-xs leading-5 text-ink-muted">{text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NewTicket() {
  const { t, n } = useLanguage();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const presetOrder = params.get("order") || "";
  const presetRequest = params.get("request") || "";
  const [form, setForm] = useState({
    category: TICKET_CATEGORIES.includes(params.get("category")) ? params.get("category") : "",
    subject: "", body: "",
    link: presetOrder ? `order:${presetOrder}` : presetRequest ? `request:${presetRequest}` : "",
  });
  const [file, setFile] = useState(null);
  const [options, setOptions] = useState({ orders: [], requests: [] });
  const [state, setState] = useState({ busy: false, error: "" });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  useEffect(() => {
    let ignore = false;
    api("/support/link-options").then((d) => { if (!ignore) setOptions(d); }).catch(() => {});
    return () => { ignore = true; };
  }, []);

  async function submit(e) {
    e.preventDefault();
    const problem = attachmentProblem(file);
    if (problem) return setState({ busy: false, error: t(problem) });
    setState({ busy: true, error: "" });
    const [linkKind = "", linkId = ""] = form.link ? form.link.split(":") : [];
    try {
      const { ticket } = await sendForm("/support/tickets", { subject: form.subject, category: form.category, body: form.body, linkKind, linkId }, file);
      navigate(`/support/${ticket._id}`, { state: { notice: t("support.created", { number: n(ticket.number, { useGrouping: false }) }) } });
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  }

  const field = "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink";
  const hasLinks = options.orders.length > 0 || options.requests.length > 0;
  return (
    <form onSubmit={submit} className="animate-fade-in mt-6 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6" aria-labelledby="new-ticket">
      <h2 id="new-ticket" className="font-sans text-lg font-semibold text-ink">{t("support.newTitle")}</h2>
      <label className="mt-4 block text-sm font-medium text-ink">{t("support.category")}
        <select required value={form.category} onChange={set("category")} className={field}>
          <option value="" disabled>{t("support.choose")}</option>
          {TICKET_CATEGORIES.map((c) => <option key={c} value={c}>{t(`support.category.${c}`)}</option>)}
        </select>
      </label>
      {hasLinks && (
        <label className="mt-3 block text-sm font-medium text-ink">{t("support.link")}
          <select value={form.link} onChange={set("link")} className={field}>
            <option value="">{t("support.linkNone")}</option>
            {options.orders.map((o) => <option key={o.id} value={`order:${o.id}`}>{t("support.linkOrder", { label: o.label })}</option>)}
            {options.requests.map((r) => <option key={r.id} value={`request:${r.id}`}>{t("support.linkRequest", { label: r.label })}</option>)}
          </select>
        </label>
      )}
      <label className="mt-3 block text-sm font-medium text-ink">{t("support.subject")}
        <input required minLength={3} maxLength={120} value={form.subject} onChange={set("subject")} className={field} />
      </label>
      <label htmlFor="ticket-body" className="mt-3 block text-sm font-medium text-ink">{t("support.body")}</label>
      <p id="ticket-body-hint" className="text-xs text-ink-muted">{t("support.bodyHint")}</p>
      <textarea id="ticket-body" required rows={6} maxLength={4000} value={form.body} onChange={set("body")} aria-describedby="ticket-body-hint" className={field} />
      <FileField id="ticket-file" file={file} onChange={setFile} />
      {state.error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={state.busy} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          <Send size={15} aria-hidden="true" /> {state.busy ? t("support.sending") : t("support.send")}
        </button>
        <Link to="/support" className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-brand-text">{t("support.cancel")}</Link>
      </div>
    </form>
  );
}

function Attachment({ ticketId, message }) {
  const { t } = useLanguage();
  const [error, setError] = useState("");
  if (!message.attachment) return null;
  return (
    <span className="mt-2 block">
      <button type="button" onClick={() => openAttachment(ticketId, message._id).catch((err) => setError(err.message))}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-brand-text">
        <Paperclip size={14} aria-hidden="true" /> {message.attachment.fileName} ({fileSizeLabel(message.attachment.fileSize)})
        <span className="sr-only">{t("support.openFile")}</span>
      </button>
      {error && <span role="alert" className="ml-2 text-xs text-danger-text">{error}</span>}
    </span>
  );
}

function TicketView({ id, initialNotice }) {
  const { t, n } = useLanguage();
  const when = useWhen();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [body, setBody] = useState("");
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [state, setState] = useState({ busy: false, error: "", notice: initialNotice || "" });

  useEffect(() => {
    let ignore = false;
    api(`/support/tickets/${id}`)
      .then((d) => { if (!ignore) setData({ ...d, loadedAt: Date.now() }); }) // the time, for "closed too long ago"
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [id]);

  async function reply(e) {
    e.preventDefault();
    const problem = attachmentProblem(file);
    if (problem) return setState({ busy: false, error: t(problem), notice: "" });
    setState({ busy: true, error: "", notice: "" });
    try {
      const d = await sendForm(`/support/tickets/${id}/messages`, { body }, file);
      setData((old) => ({ ...old, ticket: d.ticket }));
      setBody(""); setFile(null); setFileKey((k) => k + 1);
      setState({ busy: false, error: "", notice: t("support.replied") });
    } catch (err) {
      setState({ busy: false, error: err.message, notice: "" });
    }
  }

  async function close() {
    setState({ busy: true, error: "", notice: "" });
    try {
      const d = await api(`/support/tickets/${id}/close`, { method: "POST" });
      setData((old) => ({ ...old, ticket: d.ticket }));
      setState({ busy: false, error: "", notice: t("support.closedThanks") });
    } catch (err) {
      setState({ busy: false, error: err.message, notice: "" });
    }
  }

  if (error) return <p role="alert" className="mt-6 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>;
  if (!data) return <div className="mt-6 h-64 animate-pulse rounded-2xl bg-line" aria-busy="true" />;
  const tk = data.ticket;
  const reopenDays = data.reopenDays || 30;
  const tooOld = tk.status === "closed" && tk.closedAt && data.loadedAt - new Date(tk.closedAt).getTime() > reopenDays * 86400000;

  return (
    <section aria-labelledby="ticket-subject" className="animate-fade-in mt-6 rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
      <p className="text-xs text-ink-muted">{t("support.ticketNo", { number: n(tk.number, { useGrouping: false }) })} · {t(`support.category.${tk.category}`)}</p>
      <div className="mt-1 flex flex-wrap items-start justify-between gap-2">
        <h2 id="ticket-subject" className="font-sans text-xl font-semibold text-ink">{tk.subject}</h2>
        <Badge tone={STATUS_TONE[tk.status]}>{t(`support.status.${tk.status}`)}</Badge>
      </div>
      {tk.link?.kind && <p className="mt-1 text-sm text-ink-muted">{t("support.about", { label: tk.link.label })}</p>}

      <ol className="mt-5 space-y-3" aria-label={t("support.conversation")}>
        {tk.messages.map((m) => (
          <li key={m._id} className={`flex items-start gap-2.5 ${m.from === "team" ? "mr-6" : "ml-6 flex-row-reverse"}`}>
            <span aria-hidden="true" className={`mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${m.from === "team" ? "bg-brand text-white" : "bg-line text-ink"}`}>
              {m.from === "team" ? <LifeBuoy size={15} /> : <UserRound size={15} />}
            </span>
            <div className={`min-w-0 flex-1 rounded-2xl px-4 py-3 ${m.from === "team" ? "rounded-tl-sm bg-brand-soft" : "rounded-tr-sm border border-line bg-page"}`}>
              <p className="text-xs font-semibold text-ink">
                {m.from === "team" ? t("support.team") : t("support.you")}
                <span className="ml-2 font-normal text-ink-muted">{when(m.createdAt)}</span>
              </p>
              <p className="mt-1 whitespace-pre-line break-words text-sm text-ink">{m.body}</p>
              <Attachment ticketId={tk._id} message={m} />
            </div>
          </li>
        ))}
      </ol>

      {tk.status === "open" && <p className="mt-4 text-sm text-ink-muted">{t("support.waiting")}</p>}
      {state.notice && <p role="status" className="mt-4 flex items-center gap-2 rounded-lg bg-brand-soft px-3 py-2 text-sm text-ink"><CheckCircle2 size={16} aria-hidden="true" className="text-brand-text" />{state.notice}</p>}
      {state.error && <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}

      {tooOld ? (
        <p className="mt-5 rounded-lg bg-page px-3 py-2 text-sm text-ink-muted">
          {t("support.closedOld")} <Link to="/support/new" className="font-medium text-brand-text hover:underline">{t("support.new")}</Link>
        </p>
      ) : (
        <form onSubmit={reply} className="mt-5 border-t border-line pt-4">
          {tk.status === "closed" && <p className="mb-2 text-sm text-ink-muted">{t("support.closedNote", { days: n(reopenDays) })}</p>}
          <label htmlFor="ticket-reply" className="text-sm font-medium text-ink">{t("support.reply")}</label>
          <textarea id="ticket-reply" required rows={4} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)}
            className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink" />
          <FileField id="reply-file" file={file} onChange={setFile} resetKey={fileKey} />
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" disabled={state.busy || !body.trim()} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
              <Send size={15} aria-hidden="true" /> {state.busy ? t("support.sending") : t("support.sendReply")}
            </button>
            {tk.status !== "closed" && (
              <button type="button" disabled={state.busy} onClick={close} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-brand-text disabled:opacity-60">
                <CheckCircle2 size={15} aria-hidden="true" /> {t("support.solved")}
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}

export default function SupportPage() {
  const { t } = useLanguage();
  const { id } = useParams();
  const [params] = useSearchParams();
  const isNew = id === "new";
  const notice = useLocation().state?.notice || ""; // "Ticket #1001 sent", after opening one

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      {id && (
        <Link to="/support" className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
          <ArrowLeft size={15} aria-hidden="true" /> {t("support.back")}
        </Link>
      )}
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#5B3E96] p-6 text-white shadow-lg shadow-brand/20 sm:p-8">
        <div aria-hidden="true" className="absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
        <div aria-hidden="true" className="absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/5" />
        <div className="relative">
          <p className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-widest text-white/80">
            <LifeBuoy size={15} aria-hidden="true" /> {t("support.eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t("support.title")}</h1>
          {!id && <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85">{t("support.intro")}</p>}
        </div>
      </section>
      {!id && <TicketList />}
      {isNew && <NewTicket key={params.toString()} />}
      {id && !isNew && <TicketView key={id} id={id} initialNotice={notice} />}
    </div>
  );
}
