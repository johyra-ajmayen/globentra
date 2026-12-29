import { Fragment, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Circle, CircleDot, Lock, Mail, MessageCircle, MinusCircle, Paperclip, Phone, Send, Trash2, XCircle } from "lucide-react";
import { api } from "../../lib/api";
import { downloadProtectedFile } from "../../lib/downloadFile";
import { ATTACHMENT_ACCEPT, attachmentProblem, fileSizeLabel, sendForm } from "../../lib/support";
import Badge from "../../components/Badge";
import { useAuth } from "../../context/AuthContext";
import { isStaff } from "../../lib/roles";
import ConfirmDialog from "../../components/ConfirmDialog";
import { ENQUIRY_STATUS_ADMIN, ENQUIRY_DETAIL_ADMIN, FINAL_ENQUIRY_STATUSES, SERVICE_ADMIN_NAMES } from "../../lib/services";
import { fillQuickReply, quickRepliesFor } from "../../lib/quickReplies";
import en from "../../i18n/en";

// The customer's journey as the team sees it (same steps as on "My enquiries").
const STEP_NAMES = { received: "Request received", reply: "First reply", options: "Options and costs sent", decision: "Customer decides", work: "Work in progress", done: "Finished" };
const STEP_ICONS = { done: CheckCircle2, current: CircleDot, skipped: MinusCircle, upcoming: Circle };

// One service enquiry ("case") for an admin: who asked and what, the conversation with the
// customer, private notes (only the team sees them), status with a reason, the next step the
// customer sees, who handles it, and an estimate in taka the customer accepts or declines.
// Staff members' messages are checked by an admin before the customer sees them (ReviewBox).
// Backend: controllers/enquiryController.js. Admin pages stay in English.

// A file sent with a message: opened through a short-lived private link (the opening is logged).
function CaseFile({ caseId, message }) {
  const [error, setError] = useState("");
  return (
    <span className="mt-2 block">
      <button type="button" onClick={() => downloadProtectedFile(`/admin/service-waitlist/${caseId}/files/${message._id}`).catch((err) => setError(err.message))}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-brand-text">
        <Paperclip size={14} aria-hidden="true" /> {message.attachment.fileName} ({fileSizeLabel(message.attachment.fileSize)}){" "}
        <span className="sr-only">Open the attachment</span>
      </button>
      {error && <span role="alert" className="ml-2 text-xs text-danger-text">{error}</span>}
    </span>
  );
}

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";
const button = "inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium text-ink hover:border-brand-text hover:text-brand-text disabled:opacity-50";
const primary = "inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50";
const WAYS = { email: "Email", phone: "Phone call", whatsapp: "WhatsApp" };
const QUOTE_STATES = { proposed: "Waiting for the customer", accepted: "Accepted", declined: "Declined", withdrawn: "Withdrawn" };
const PAYMENT_STATES = { unpaid: "waiting for the customer to pay", paid: "paid", refunded: "refunded" };
const taka = (v) => `৳${new Intl.NumberFormat("en-IN").format(v)}`;
const when = (d) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dhaka" });
const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const lines = (text) => text.split("\n").map((l) => l.trim()).filter(Boolean);
const whatsappLink = (phone) => {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d.startsWith("0") ? `88${d}` : d}`;
};

// A staff message that is not sent yet. Admins: send it (as written or corrected), or return it
// with a note. The writer: correct a returned message (it goes back for a check), or withdraw it.
function ReviewBox({ caseId, message, isAdmin, isAuthor, busy, act }) {
  const [mode, setMode] = useState(""); // "" | "edit" | "return"
  const [text, setText] = useState(message.body);
  const [note, setNote] = useState("");
  const base = `/admin/service-waitlist/${caseId}/messages/${message._id}`;
  const waiting = message.review === "waiting";
  const field = "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink";
  const small = "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60";
  const done = () => setMode("");

  return (
    <div className="mt-2 rounded-lg border border-warm bg-warm/20 p-3">
      <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink">
        <Badge tone="warm">{waiting ? "Waiting for admin check" : "Returned for changes"}</Badge>
        <span className="font-normal text-ink-muted">The customer does not see this yet.</span>
      </p>
      {!waiting && message.reviewNote && (
        <p className="mt-2 text-sm text-ink"><span className="font-semibold">Admin's note{message.reviewedBy?.fullName ? ` (${message.reviewedBy.fullName})` : ""}:</span> {message.reviewNote}</p>
      )}

      {mode === "edit" && (
        <form className="mt-2" onSubmit={(e) => {
          e.preventDefault();
          act(`review-${message._id}`, isAdmin && waiting ? `${base}/approve` : base,
            isAdmin && waiting ? { method: "POST", body: { body: text.trim() } } : { method: "PATCH", body: { body: text.trim() } }, done);
        }}>
          <label htmlFor={`edit-${message._id}`} className="text-xs font-medium text-ink">{isAdmin && waiting ? "Correct the text, then send it" : "Your corrected message"}</label>
          <textarea id={`edit-${message._id}`} rows={4} required minLength={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} className={field} />
          <div className="mt-2 flex gap-2">
            <button type="submit" disabled={busy} className={`${small} bg-brand text-white hover:bg-brand-hover`}>
              <Send size={13} aria-hidden="true" /> {isAdmin && waiting ? "Send corrected message" : "Send for check again"}
            </button>
            <button type="button" onClick={done} className={`${small} text-ink-muted hover:bg-line`}>Cancel</button>
          </div>
        </form>
      )}

      {mode === "return" && (
        <form className="mt-2" onSubmit={(e) => { e.preventDefault(); act(`review-${message._id}`, `${base}/return`, { method: "POST", body: { note: note.trim() } }, done); }}>
          <label htmlFor={`note-${message._id}`} className="text-xs font-medium text-ink">What should change? (the staff member sees this)</label>
          <textarea id={`note-${message._id}`} rows={2} required minLength={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className={field} />
          <div className="mt-2 flex gap-2">
            <button type="submit" disabled={busy} className={`${small} bg-ink text-surface hover:opacity-90`}>Return with note</button>
            <button type="button" onClick={done} className={`${small} text-ink-muted hover:bg-line`}>Cancel</button>
          </div>
        </form>
      )}

      {!mode && (
        <div className="mt-2 flex flex-wrap gap-2">
          {isAdmin && waiting && (
            <>
              <button type="button" disabled={busy} onClick={() => act(`review-${message._id}`, `${base}/approve`, { method: "POST", body: {} })} className={`${small} bg-brand text-white hover:bg-brand-hover`}>
                <CheckCircle2 size={13} aria-hidden="true" /> Approve and send
              </button>
              <button type="button" onClick={() => setMode("edit")} className={`${small} border border-line text-ink hover:bg-brand-soft`}>Correct and send</button>
              <button type="button" onClick={() => setMode("return")} className={`${small} border border-line text-ink hover:bg-brand-soft`}>Return with a note</button>
            </>
          )}
          {(isAuthor || isAdmin) && !waiting && (
            <button type="button" onClick={() => setMode("edit")} className={`${small} bg-brand text-white hover:bg-brand-hover`}>Correct it</button>
          )}
          {(isAuthor || isAdmin) && (
            <button type="button" disabled={busy} onClick={() => act(`review-${message._id}`, base, { method: "DELETE" })} className={`${small} text-danger-text hover:bg-danger-bg`}>
              <Trash2 size={13} aria-hidden="true" /> Withdraw
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function Section({ title, hint, children }) {
  const id = `case-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <section aria-labelledby={id} className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <h2 id={id} className="text-base font-semibold text-ink">{title}</h2>
      {hint && <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

// The Apply form's answers, in the order the team reads them.
const APPLICATION_ADMIN = [
  ["packageTitle", "Package"], ["target", "Applying for"], ["opportunityTitle", "Opportunity"], ["deadline", "Deadline"],
  ["education", "Highest qualification"], ["institution", "Institution"], ["result", "Result"], ["englishTest", "English test"],
  ["passportStatus", "Passport"], ["dateOfBirth", "Date of birth"], ["address", "Address"], ["notes", "Notes"],
  ["termsAcceptedAt", "Accepted the Terms and Refund Policy"],
];

export default function AdminEnquiryCase({ id, onBack, onChanged }) {
  const { user } = useAuth();
  const canDelete = !isStaff(user); // deleting a request is for admins only (the server checks too)
  const [state, setState] = useState({ id: "", data: null, error: "" });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Forms
  const [reply, setReply] = useState({ body: "", askCustomer: false, file: null, deliverable: false });
  const [fileKey, setFileKey] = useState(0);
  const [note, setNote] = useState("");
  const [update, setUpdate] = useState(null); // { status, reason, nextStep, assignedTo }
  const [quote, setQuote] = useState(null);

  useEffect(() => {
    let ignore = false;
    api(`/admin/service-waitlist/${id}`)
      .then((data) => { if (!ignore) setState({ id, data, error: "" }); })
      .catch((err) => { if (!ignore) setState({ id, data: null, error: err.message }); });
    return () => { ignore = true; };
  }, [id]);

  const data = state.id === id ? state.data : null;
  const enquiry = data?.enquiry;
  // The forms start from the saved case, and again after each change.
  const form = update || (enquiry && { status: enquiry.status, reason: "", nextStep: enquiry.nextStep || "", assignedTo: enquiry.assignedTo?._id || "" });
  const quoteForm = quote || { title: "", amount: "", kind: "estimate", includes: "", excludes: "", note: "", validUntil: "" };

  async function act(name, path, options, done) {
    setBusy(name);
    setError("");
    setSaved("");
    try {
      // options: api() options, or a function that sends the request itself (a form with a file)
      const result = typeof options === "function" ? await options() : await api(path, options);
      setState({ id, data: result, error: "" });
      done?.();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    }
    setBusy("");
  }

  if (state.id !== id) return <p role="status" className="text-sm text-ink-muted">Loading…</p>;
  if (!enquiry) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={onBack} className={button}><ArrowLeft size={15} aria-hidden="true" /> All requests</button>
        <p role="alert" className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-text">{state.error || "Request not found"}</p>
      </div>
    );
  }

  const final = FINAL_ENQUIRY_STATUSES.includes(enquiry.status);
  const details = Object.entries(enquiry.details || {}).filter(([, v]) => v);
  const saveUpdate = (e) => {
    e.preventDefault();
    const body = {};
    if (form.status !== enquiry.status) { body.status = form.status; body.reason = form.reason.trim(); }
    if (form.nextStep.trim() !== (enquiry.nextStep || "")) body.nextStep = form.nextStep.trim();
    if ((form.assignedTo || "") !== (enquiry.assignedTo?._id || "")) body.assignedTo = form.assignedTo || null;
    if (!Object.keys(body).length) { setError("Nothing changed yet."); return; }
    act("update", `/admin/service-waitlist/${id}`, { method: "PATCH", body }, () => { setUpdate(null); setSaved("Saved. The customer was told about a new status or next step."); });
  };
  const sendQuote = (e) => {
    e.preventDefault();
    act("quote", `/admin/service-waitlist/${id}/quote`, {
      method: "PUT",
      body: {
        title: quoteForm.title.trim(), amount: Number(quoteForm.amount), kind: quoteForm.kind,
        includes: lines(quoteForm.includes), excludes: lines(quoteForm.excludes), note: quoteForm.note.trim(),
        validUntil: quoteForm.validUntil || null,
      },
    }, () => { setQuote(null); setSaved("Estimate sent to the customer."); });
  };

  return (
    <div className="space-y-5">
      <button type="button" onClick={onBack} className={button}><ArrowLeft size={15} aria-hidden="true" /> All requests</button>

      <header className="space-y-2">
        <p className="text-sm font-medium text-ink-muted">{SERVICE_ADMIN_NAMES[enquiry.service]}</p>
        <h1 className="text-2xl font-bold text-ink">{enquiry.reference || "Request"} · {enquiry.name}</h1>
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
          <Badge tone={final ? "muted" : "brand"}>{ENQUIRY_STATUS_ADMIN[enquiry.status]}</Badge>
          {enquiry.overdue && <Badge tone="danger">Reply overdue</Badge>}
          {!enquiry.firstReplyAt && !final && !enquiry.overdue && <span>First reply due {when(enquiry.replyDueAt)} (Bangladesh time)</span>}
          {enquiry.firstReplyAt && <span>First replied {when(enquiry.firstReplyAt)}</span>}
          <span>Asked {when(enquiry.createdAt)}</span>
        </div>
      </header>

      {error && <p role="alert" className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-text">{error}</p>}
      {saved && <p role="status" className="rounded-lg bg-brand-soft px-4 py-3 text-sm text-brand-text">{saved}</p>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-5">
          <Section title="The request">
            <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
              <dt className="text-ink-muted">Email</dt><dd className="break-all text-ink">{enquiry.email}</dd>
              {enquiry.phone && <><dt className="text-ink-muted">Phone</dt><dd className="text-ink">{enquiry.phone}</dd></>}
              <dt className="text-ink-muted">Prefers</dt><dd className="text-ink">{WAYS[enquiry.contactBy] || "Email"}, in {enquiry.language === "bn" ? "Bangla" : "English"}</dd>
              <dt className="text-ink-muted">Account</dt>
              <dd className="text-ink">{enquiry.user ? `Signed in as ${enquiry.user.fullName}` : "Visitor (no account): replies go by email"}</dd>
              {enquiry.option && <><dt className="text-ink-muted">About</dt><dd className="font-medium text-ink">{enquiry.option}</dd></>}
              {enquiry.country && <><dt className="text-ink-muted">Country</dt><dd className="text-ink">{enquiry.country}</dd></>}
              {details.map(([key, value]) => (
                <Fragment key={key}><dt className="text-ink-muted">{ENQUIRY_DETAIL_ADMIN[key] || key}</dt><dd className="text-ink">{value}</dd></Fragment>
              ))}
            </dl>
            {enquiry.message && <p className="mt-3 whitespace-pre-line break-words rounded-lg bg-page p-3 text-sm text-ink">{enquiry.message}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={`mailto:${enquiry.email}?subject=${encodeURIComponent(`GLOBENTRA: your enquiry ${enquiry.reference || ""}`.trim())}`} className={button}><Mail size={15} aria-hidden="true" /> Email</a>
              {enquiry.phone && <a href={`tel:${enquiry.phone.replace(/[^+\d]/g, "")}`} className={button}><Phone size={15} aria-hidden="true" /> Call</a>}
              {enquiry.phone && (
                <a href={whatsappLink(enquiry.phone)} target="_blank" rel="noreferrer" className={button}>
                  <MessageCircle size={15} aria-hidden="true" /> WhatsApp<span className="sr-only"> (opens in a new tab)</span>
                </a>
              )}
            </div>
          </Section>

          {enquiry.application && (
            <Section title="Application (Apply and pay)" hint="What the customer filled in on the Apply page. Their documents are in the conversation below.">
              <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
                {APPLICATION_ADMIN.filter(([key]) => enquiry.application[key]).map(([key, label]) => (
                  <Fragment key={key}><dt className="text-ink-muted">{label}</dt><dd className="whitespace-pre-line break-words text-ink">{key === "opportunityTitle" && enquiry.application.opportunity
                    ? <a href={`/opportunities/${enquiry.application.opportunity}`} target="_blank" rel="noreferrer" className="font-medium text-brand-text underline">{enquiry.application[key]}</a>
                    : key === "termsAcceptedAt" || key === "submittedAt" ? when(enquiry.application[key]) : enquiry.application[key]}</dd></Fragment>
                ))}
              </dl>
            </Section>
          )}

          <Section title="Conversation" hint="The customer sees these messages on “My enquiries” and gets them by email.">
            {enquiry.messages.length === 0 ? (
              <p className="text-sm text-ink-muted">No messages yet. Send the first reply below.</p>
            ) : (
              <ol className="space-y-3">
                {enquiry.messages.map((m) => (
                  <li key={m._id} className={`rounded-lg p-3 text-sm ${m.from === "team" ? `ml-6 ${m.review ? "border border-dashed border-warm bg-surface" : "bg-brand-soft"}` : "mr-6 bg-page"}`}>
                    <p className="text-xs text-ink-muted">{m.from === "team" ? (m.auto ? "Automatic acknowledgement (sent by the system)" : `Team${m.author?.fullName ? ` (${m.author.fullName})` : ""}`) : enquiry.name} · {when(m.createdAt)}</p>
                    {m.deliverable && <Badge tone="brand">Finished document</Badge>}
                    <p className="mt-1 whitespace-pre-line break-words text-ink">{m.body}</p>
                    {m.attachment && <CaseFile caseId={id} message={m} />}
                    {m.review && (
                      <ReviewBox key={`${m.review}|${m.body}`} caseId={id} message={m} isAdmin={!isStaff(user)} isAuthor={Boolean(user?.id) && String(m.author?._id) === String(user.id)}
                        busy={busy === `review-${m._id}`} act={act} />
                    )}
                  </li>
                ))}
              </ol>
            )}
            {!final && (
              <form className="mt-4 space-y-2" onSubmit={(e) => {
                e.preventDefault();
                const problem = attachmentProblem(reply.file);
                if (problem) { setError(problem === "support.fileSize" ? "The file is too large (max 5 MB)." : "Only pictures (JPG, PNG, WebP) and PDF files can be attached."); return; }
                const path = `/admin/service-waitlist/${id}/messages`;
                const fields = { body: reply.body.trim(), askCustomer: reply.askCustomer };
                // A finished document is a message with its file, shown to the customer under "Your finished documents".
                const formFields = { ...fields, askCustomer: String(fields.askCustomer), deliverable: String(Boolean(reply.file && reply.deliverable)) };
                act("message", path, reply.file ? () => sendForm(path, formFields, reply.file) : { method: "POST", body: fields },
                  () => { setReply({ body: "", askCustomer: false, file: null, deliverable: false }); setFileKey((k) => k + 1); setSaved(isStaff(user) ? "Sent to an admin for checking. The customer sees it once it is approved." : "Message sent to the customer."); });
              }}>
                <div>
                  <label htmlFor="case-quick" className="block text-sm font-medium text-ink">Ready replies</label>
                  <select id="case-quick" value="" aria-describedby="case-quick-hint" className={inputClass}
                    onChange={(e) => {
                      const chosen = quickRepliesFor(enquiry.service).find((r) => r.key === e.target.value);
                      if (!chosen) return;
                      const text = fillQuickReply(chosen, { name: enquiry.name, reference: enquiry.reference, language: enquiry.language });
                      setReply({ ...reply, body: text, askCustomer: chosen.ask });
                    }}>
                    <option value="">Choose a ready reply…</option>
                    {quickRepliesFor(enquiry.service).map((r) => <option key={r.key} value={r.key}>{r.label}{r.ask ? " (asks the customer)" : ""}</option>)}
                  </select>
                  <p id="case-quick-hint" className="mt-1 text-xs text-ink-muted">Fills the message in {enquiry.language === "bn" ? "Bangla" : "English"}, the customer's language. Read and edit it before sending.</p>
                </div>
                <label htmlFor="case-reply" className="block text-sm font-medium text-ink">Message to the customer</label>
                <textarea id="case-reply" value={reply.body} onChange={(e) => setReply({ ...reply, body: e.target.value })} required minLength={2} maxLength={2000} rows={4} className={inputClass} />
                <label className="flex items-start gap-2 text-sm text-ink">
                  <input type="checkbox" checked={reply.askCustomer} onChange={(e) => setReply({ ...reply, askCustomer: e.target.checked })} className="mt-1" />
                  <span>This asks the customer for information (status becomes “Waiting for customer”)</span>
                </label>
                <div>
                  <label htmlFor="case-file" className="block text-sm font-medium text-ink">Attach a picture or PDF (optional, max 5 MB)</label>
                  <input key={fileKey} id="case-file" type="file" accept={ATTACHMENT_ACCEPT} onChange={(e) => setReply({ ...reply, file: e.target.files?.[0] || null })}
                    className="mt-1 block w-full text-sm text-ink-muted file:mr-3 file:min-h-10 file:rounded-lg file:border file:border-line file:bg-surface file:px-3 file:text-ink" />
                  <p className="mt-1 text-xs text-ink-muted">For example a checklist or a proposal. Only this customer and the team can open it.</p>
                </div>
                <label className={`flex items-start gap-2 text-sm ${reply.file ? "text-ink" : "text-ink-muted"}`}>
                  <input type="checkbox" checked={Boolean(reply.file && reply.deliverable)} disabled={!reply.file} onChange={(e) => setReply({ ...reply, deliverable: e.target.checked })} className="mt-1" />
                  <span>This is a finished document (the customer downloads it under “Your finished documents” and gets an email)</span>
                </label>
                {isStaff(user) && <p className="text-xs text-ink-muted">An admin checks your message before the customer gets it. You are told when it is sent or if it needs changes.</p>}
                <button type="submit" disabled={busy === "message"} className={primary}><Send size={15} aria-hidden="true" /> {isStaff(user) ? "Send for admin check" : "Send message"}</button>
              </form>
            )}
          </Section>

          <Section title="Estimate" hint="A price in taka for paid help. The customer accepts or declines it on “My enquiries”.">
            {enquiry.quote && (
              <div className="mb-4 rounded-lg border border-line p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-ink">{enquiry.quote.title}: {taka(enquiry.quote.amount)} ({enquiry.quote.kind === "quote" ? "fixed quote" : "estimate"})</p>
                  <Badge tone={enquiry.quote.status === "accepted" ? "brand" : "muted"}>{QUOTE_STATES[enquiry.quote.status]}</Badge>
                </div>
                {enquiry.quote.includes?.length > 0 && <p className="mt-2 text-ink"><span className="text-ink-muted">Includes:</span> {enquiry.quote.includes.join("; ")}</p>}
                {enquiry.quote.excludes?.length > 0 && <p className="mt-1 text-ink"><span className="text-ink-muted">Not included:</span> {enquiry.quote.excludes.join("; ")}</p>}
                {enquiry.quote.validUntil && <p className="mt-1 text-ink-muted">Valid until {day(enquiry.quote.validUntil)}</p>}
                {enquiry.quote.status === "accepted" && enquiry.quote.paymentStatus && enquiry.quote.paymentStatus !== "not-required" && (
                  <p className="mt-1 text-ink"><span className="text-ink-muted">Payment:</span> {PAYMENT_STATES[enquiry.quote.paymentStatus]} (see Orders)</p>
                )}
                {data.payment?.gatewayValId && (
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-ink">
                    <Badge tone="brand">Verified by SSLCommerz</Badge>
                    <span className="text-xs text-ink-muted">Validation ID <span className="font-mono">{data.payment.gatewayValId}</span>{data.payment.paidAt ? ` · paid ${when(data.payment.paidAt)}` : ""}</span>
                  </p>
                )}
                {data.payment?.refundRequest?.status === "pending" && <p className="mt-1"><Badge tone="warm">Refund requested</Badge> <span className="text-xs text-ink-muted">Decide it in Payments &amp; refunds.</span></p>}
                {enquiry.quote.declineReason && <p className="mt-1 text-ink"><span className="text-ink-muted">Customer’s reason:</span> {enquiry.quote.declineReason}</p>}
                {enquiry.quote.status === "proposed" && (
                  <button type="button" disabled={busy === "withdraw"} className={`${button} mt-3`}
                    onClick={() => act("withdraw", `/admin/service-waitlist/${id}/quote`, { method: "DELETE" }, () => setSaved("Estimate withdrawn."))}>
                    Withdraw estimate
                  </button>
                )}
              </div>
            )}
            {!final && enquiry.quote?.status !== "accepted" && (
              <form className="grid gap-3 sm:grid-cols-2" onSubmit={sendQuote}>
                <div className="sm:col-span-2">
                  <label htmlFor="quote-title" className="block text-sm font-medium text-ink">What it is for</label>
                  <input id="quote-title" value={quoteForm.title} onChange={(e) => setQuote({ ...quoteForm, title: e.target.value })} required minLength={3} maxLength={150} placeholder="Hospital shortlist and appointment coordination" className={inputClass} />
                </div>
                <div>
                  <label htmlFor="quote-amount" className="block text-sm font-medium text-ink">Amount (৳, taka)</label>
                  <input id="quote-amount" type="number" min={0} max={100000000} step={1} value={quoteForm.amount} onChange={(e) => setQuote({ ...quoteForm, amount: e.target.value })} required className={inputClass} />
                </div>
                <div>
                  <label htmlFor="quote-kind" className="block text-sm font-medium text-ink">Kind</label>
                  <select id="quote-kind" value={quoteForm.kind} onChange={(e) => setQuote({ ...quoteForm, kind: e.target.value })} className={inputClass}>
                    <option value="estimate">Estimate (may change)</option>
                    <option value="quote">Fixed quote</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="quote-includes" className="block text-sm font-medium text-ink">Includes (one per line)</label>
                  <textarea id="quote-includes" value={quoteForm.includes} onChange={(e) => setQuote({ ...quoteForm, includes: e.target.value })} rows={3} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="quote-excludes" className="block text-sm font-medium text-ink">Not included (one per line)</label>
                  <textarea id="quote-excludes" value={quoteForm.excludes} onChange={(e) => setQuote({ ...quoteForm, excludes: e.target.value })} rows={3} placeholder={"Hospital bills\nFlights and visa fees"} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="quote-valid" className="block text-sm font-medium text-ink">Valid until (optional)</label>
                  <input id="quote-valid" type="date" value={quoteForm.validUntil} onChange={(e) => setQuote({ ...quoteForm, validUntil: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="quote-note" className="block text-sm font-medium text-ink">Note for the customer (optional)</label>
                  <input id="quote-note" value={quoteForm.note} onChange={(e) => setQuote({ ...quoteForm, note: e.target.value })} maxLength={500} className={inputClass} />
                </div>
                <div className="sm:col-span-2">
                  <button type="submit" disabled={busy === "quote"} className={primary}>{enquiry.quote?.status === "proposed" ? "Replace the estimate" : "Send estimate"}</button>
                </div>
              </form>
            )}
          </Section>
        </div>

        <div className="space-y-5">
          {enquiry.journey && (
            <Section title="Customer's journey" hint="What the customer sees on “My enquiries”. Future dates are targets in working days.">
              <ol className="space-y-2 text-sm">
                {enquiry.journey.steps.map((s) => {
                  const stopped = enquiry.journey.cancelled && s.key === "done";
                  const Icon = stopped ? XCircle : STEP_ICONS[s.state] || Circle;
                  return (
                    <li key={s.key} aria-current={s.state === "current" ? "step" : undefined} className="flex items-start gap-2">
                      <Icon size={16} aria-hidden="true" className={`mt-0.5 shrink-0 ${s.state === "done" ? "text-success-text" : s.state === "current" ? "text-brand-text" : "text-ink-muted"}`} />
                      <span className={s.state === "upcoming" || s.state === "skipped" ? "text-ink-muted" : "text-ink"}>
                        {stopped ? "Cancelled" : STEP_NAMES[s.key]}
                        <span className="block text-xs text-ink-muted">
                          {s.at ? when(s.at) : s.state === "skipped" ? "Skipped" : s.expected ? `Target: ${when(s.expected)}` : s.state === "current" ? "Now" : ""}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            </Section>
          )}

          {en[`services.${enquiry.service}.ready1`] && (
            <Section title="Customer's checklist" hint="What the customer has ticked as ready from the service's “Get ready” list.">
              <p className="text-sm font-medium text-ink">{(enquiry.checklistDone || []).length} of 5 ready</p>
              <ul className="mt-2 space-y-1 text-sm">
                {[1, 2, 3, 4, 5].map((n) => {
                  const ready = (enquiry.checklistDone || []).includes(n);
                  return (
                    <li key={n} className="flex items-start gap-2">
                      {ready ? <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-success-text" /> : <Circle size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-muted" />}
                      <span className={ready ? "text-ink" : "text-ink-muted"}>{en[`services.${enquiry.service}.ready${n}`]}<span className="sr-only">{ready ? " (ready)" : " (not yet)"}</span></span>
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}

          <Section title="Status and next step" hint="The customer sees the status and the next step, never the reason.">
            <form className="space-y-3" onSubmit={saveUpdate}>
              <div>
                <label htmlFor="case-status" className="block text-sm font-medium text-ink">Status</label>
                <select id="case-status" value={form.status} onChange={(e) => setUpdate({ ...form, status: e.target.value })} className={inputClass}>
                  {Object.entries(ENQUIRY_STATUS_ADMIN).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              {form.status !== enquiry.status && (
                <div>
                  <label htmlFor="case-reason" className="block text-sm font-medium text-ink">Reason (only the team sees it)</label>
                  <input id="case-reason" value={form.reason} onChange={(e) => setUpdate({ ...form, reason: e.target.value })} maxLength={300} className={inputClass} />
                </div>
              )}
              <div>
                <label htmlFor="case-next" className="block text-sm font-medium text-ink">Next step for the customer</label>
                <textarea id="case-next" value={form.nextStep} onChange={(e) => setUpdate({ ...form, nextStep: e.target.value })} maxLength={500} rows={3} placeholder="Please send the latest X-ray report summary." className={inputClass} />
              </div>
              <div>
                <label htmlFor="case-assigned" className="block text-sm font-medium text-ink">Handled by</label>
                <select id="case-assigned" value={form.assignedTo} onChange={(e) => setUpdate({ ...form, assignedTo: e.target.value })} className={inputClass}>
                  <option value="">Nobody yet</option>
                  {data.admins.map((a) => <option key={a._id} value={a._id}>{a.fullName}{a.role === "staff" ? " (staff)" : ""}</option>)}
                </select>
              </div>
              <button type="submit" disabled={busy === "update"} className={primary}>Save</button>
            </form>
          </Section>

          <Section title="Internal notes" hint="Only the team sees these. Never sent to the customer.">
            {enquiry.notes.length === 0 ? <p className="text-sm text-ink-muted">No notes yet.</p> : (
              <ul className="space-y-2">
                {enquiry.notes.map((n) => (
                  <li key={n._id} className="rounded-lg bg-page p-3 text-sm">
                    <p className="text-xs text-ink-muted"><Lock size={12} aria-hidden="true" className="mr-1 inline" />{n.authorName || "Admin"} · {when(n.createdAt)}</p>
                    <p className="mt-1 whitespace-pre-line break-words text-ink">{n.body}</p>
                  </li>
                ))}
              </ul>
            )}
            <form className="mt-3 space-y-2" onSubmit={(e) => {
              e.preventDefault();
              act("note", `/admin/service-waitlist/${id}/notes`, { method: "POST", body: { body: note.trim() } }, () => { setNote(""); setSaved("Note saved."); });
            }}>
              <label htmlFor="case-note" className="block text-sm font-medium text-ink">Add a note</label>
              <textarea id="case-note" value={note} onChange={(e) => setNote(e.target.value)} required minLength={2} maxLength={2000} rows={2} className={inputClass} />
              <button type="submit" disabled={busy === "note"} className={button}>Save note</button>
            </form>
          </Section>

          <Section title="History">
            <ol className="space-y-2 text-sm">
              {enquiry.history.map((h, i) => (
                <li key={h._id || i} className="border-l-2 border-line pl-3">
                  <p className="font-medium text-ink">{ENQUIRY_STATUS_ADMIN[h.status] || h.status}</p>
                  <p className="text-xs text-ink-muted">{when(h.at)}{h.byName ? ` · ${h.byName}` : ""}</p>
                  {h.reason && <p className="text-xs text-ink">{h.reason}</p>}
                </li>
              ))}
            </ol>
          </Section>

          {canDelete && (
            <button type="button" onClick={() => setDeleting(true)} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-danger-text hover:border-danger-text">
              <Trash2 size={15} aria-hidden="true" /> Delete this request
            </button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleting}
        title="Delete this request?"
        message={`${enquiry.reference || "This request"} from ${enquiry.name} (${enquiry.email}) will be deleted with its messages and notes.`}
        confirmLabel="Delete"
        danger
        busy={busy === "delete"}
        onConfirm={async () => {
          setBusy("delete");
          try {
            await api(`/admin/service-waitlist/${id}`, { method: "DELETE" });
            setDeleting(false);
            onChanged?.();
            onBack();
          } catch (err) {
            setError(err.message);
            setDeleting(false);
          }
          setBusy("");
        }}
        onCancel={() => setDeleting(false)}
      />
    </div>
  );
}
