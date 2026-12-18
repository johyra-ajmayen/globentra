import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Circle, CircleDot, CreditCard, Inbox, ListChecks, Loader2, MessageSquare, MinusCircle, Paperclip, Route, Send, XCircle } from "lucide-react";
import { api } from "../lib/api";
import { downloadProtectedFile } from "../lib/downloadFile";
import { ATTACHMENT_ACCEPT, attachmentProblem, fileSizeLabel, sendForm } from "../lib/support";
import { useLanguage } from "../context/LanguageContext";
import Badge from "../components/Badge";
import ConfirmDialog from "../components/ConfirmDialog";
import { FINAL_ENQUIRY_STATUSES, formatTaka, serviceByKind } from "../lib/services";

// "My enquiries": the customer's free requests for help (medical treatment, travel, jobs, academic
// careers, relocation) as cases with a reference ("MED-1001"). The list shows each one's status
// and whether the team is waiting for the customer; one enquiry shows its progress, the team's
// messages (and a reply box), the next step, and an estimate to accept or decline.
// Backend: GET/POST /api/services/enquiries... (only the signed-in person's own enquiries).
// Internal notes and admin names never reach this page.

const dhaka = (lang, iso, withTime = false) => new Date(iso).toLocaleString(lang === "bn" ? "bn-BD" : "en-GB", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka",
  ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
});
const card = "rounded-2xl border border-line bg-surface p-5";
// Services whose page has a "Get ready" list (services.<kind>.ready1..5).
const SERVICE_CHECKLISTS = { medical: 1, travel: 1, jobs: 1, academic: 1, relocation: 1 };
const statusTone = (status) => (FINAL_ENQUIRY_STATUSES.includes(status) ? "muted" : "brand");

function ServiceIcon({ kind }) {
  const service = serviceByKind(kind);
  if (!service) return null;
  const Icon = service.icon;
  return (
    <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${service.tone.tile}`}>
      <Icon size={19} />
    </span>
  );
}

// ---------------------------------------------------------------- /enquiries
function EnquiryList() {
  const { t, lang } = useLanguage();
  const [reload, setReload] = useState(0);
  const [state, setState] = useState({ key: -1, data: null, error: "" });

  useEffect(() => {
    let ignore = false;
    api("/services/enquiries")
      .then((data) => { if (!ignore) setState({ key: reload, data, error: "" }); })
      .catch((err) => { if (!ignore) setState({ key: reload, data: null, error: err.message }); });
    return () => { ignore = true; };
  }, [reload]);

  const loading = state.key !== reload;
  const enquiries = state.data?.enquiries || [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold text-ink">{t("enq.title")}</h1>
          <p className="mt-2 text-ink-muted">{t("enq.intro")}</p>
        </div>
        {enquiries.length > 0 && (
          <Link to="/services" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:border-brand-text hover:text-brand-text">
            {t("enq.newAction")} <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </header>

      {loading && (
        <div aria-busy="true" className="mt-8 space-y-3">
          {[0, 1].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-line/60" />)}
        </div>
      )}

      {!loading && state.error && (
        <div role="alert" className="mt-8 rounded-2xl bg-danger-bg p-5 text-sm text-danger-text">
          <p>{t("enq.loadError")}</p>
          <button type="button" onClick={() => setReload((n) => n + 1)} className="mt-3 min-h-10 rounded-lg border border-current px-3 font-semibold">{t("enq.retry")}</button>
        </div>
      )}

      {!loading && state.data?.waitingForVerification > 0 && (
        <p className="mt-6 flex flex-wrap items-start gap-2 rounded-xl border border-warm bg-warm/20 px-4 py-3 text-sm text-ink">
          <AlertCircle size={17} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span className="min-w-0 flex-1">{t("enq.waiting")} <Link to="/settings" className="font-semibold text-brand-text underline">{t("enq.verifyLink")}</Link></span>
        </p>
      )}

      {!loading && state.data && enquiries.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <Inbox size={30} aria-hidden="true" className="mx-auto text-brand-text" />
          <p className="mt-3 text-ink">{t("enq.empty")}</p>
          <Link to="/services" className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">
            {t("enq.emptyAction")} <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      )}

      {!loading && enquiries.length > 0 && (
        <ul className="mt-8 space-y-3">
          {enquiries.map((e) => (
            <li key={e.reference}>
              <Link to={`/enquiries/${e.reference}`}
                className={`block ${card} transition hover:border-brand-text focus-visible:border-brand-text ${e.needsAction ? "border-l-4 border-l-warm" : ""}`}>
                <div className="flex items-start gap-3">
                  <ServiceIcon kind={e.service} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{t(`services.${e.service}.title`)}</span>
                      <span className="font-mono text-xs text-ink-muted">{e.reference}</span>
                    </div>
                    {e.option && <p className="mt-0.5 text-sm text-ink">{e.option}</p>}
                    {e.nextStep ? <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{t("enq.nextStep")}: {e.nextStep}</p>
                      : e.message && <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{e.message}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      <Badge tone={statusTone(e.status)}>{t(`enq.status.${e.status}`)}</Badge>
                      {e.needsAction && <Badge tone="warm">{t("enq.needsAction")}</Badge>}
                      <span>{t("enq.updated", { date: dhaka(lang, e.lastActivityAt || e.createdAt) })}</span>
                    </div>
                  </div>
                  <ArrowRight size={18} aria-hidden="true" className="mt-2 shrink-0 text-ink-muted" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- /enquiries/:reference
// A file sent with a message: opened through a short-lived private link.
function MessageFile({ reference, message }) {
  const { t } = useLanguage();
  const [error, setError] = useState("");
  if (!message.attachment) return null;
  return (
    <span className="mt-2 block">
      <button type="button" onClick={() => downloadProtectedFile(`/services/enquiries/${reference}/files/${message._id}`).catch((err) => setError(err.message))}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-brand-text">
        <Paperclip size={14} aria-hidden="true" /> {message.attachment.fileName} ({fileSizeLabel(message.attachment.fileSize)}){" "}
        <span className="sr-only">{t("support.openFile")}</span>
      </button>
      {error && <span role="alert" className="ml-2 text-xs text-danger-text">{error}</span>}
    </span>
  );
}

function Estimate({ enquiry, onChange }) {
  const { t, lang } = useLanguage();
  const q = enquiry.quote;
  const [asking, setAsking] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const [state, setState] = useState({ busy: false, error: "" });

  async function decide(decision) {
    setState({ busy: true, error: "" });
    try {
      const data = await api(`/services/enquiries/${enquiry.reference}/quote`, { method: "POST", body: { decision, reason: reason.trim() } });
      setAsking(false);
      setDeclining(false);
      setState({ busy: false, error: "" });
      onChange(data.enquiry);
    } catch (err) {
      setAsking(false);
      setState({ busy: false, error: err.message });
    }
  }

  return (
    <section aria-labelledby="enq-estimate" className={`${card} ${q.status === "proposed" ? "border-2 border-brand" : ""}`}>
      <h2 id="enq-estimate" className="text-sm font-semibold uppercase tracking-wide text-brand-text">{t(q.kind === "quote" ? "enq.quote" : "enq.estimate")}</h2>
      <p className="mt-2 text-lg font-semibold text-ink">{q.title}</p>
      <p className="mt-1 text-3xl font-bold text-ink">{formatTaka(lang, q.amount)}</p>
      {q.kind !== "quote" && <p className="mt-1 text-xs text-ink-muted">{t("enq.estimateNote")}</p>}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {q.includes?.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-ink">{t("enq.includes")}</h3>
            <ul className="mt-1 space-y-1 text-sm text-ink">
              {q.includes.map((item) => <li key={item} className="flex gap-2"><CheckCircle2 size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-text" /> {item}</li>)}
            </ul>
          </div>
        )}
        {q.excludes?.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-ink">{t("enq.excludes")}</h3>
            <ul className="mt-1 space-y-1 text-sm text-ink">
              {q.excludes.map((item) => <li key={item} className="flex gap-2"><Circle size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-muted" /> {item}</li>)}
            </ul>
          </div>
        )}
      </div>
      {q.note && <p className="mt-3 whitespace-pre-line text-sm text-ink">{q.note}</p>}
      {q.validUntil && <p className="mt-3 text-xs text-ink-muted">{t("enq.validUntil", { date: dhaka(lang, q.validUntil) })}</p>}

      {state.error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}
      {q.status === "accepted" && <p role="status" className="mt-4 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">{t("enq.accepted")}</p>}
      {q.status === "accepted" && q.paymentStatus === "unpaid" && q.order && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Link to={`/checkout/${q.order}`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">
            <CreditCard size={16} aria-hidden="true" /> {t("enq.payNow", { amount: formatTaka(lang, q.amount) })}
          </Link>
          <span className="text-xs text-ink-muted">{t("enq.payHint")}</span>
        </div>
      )}
      {q.paymentStatus === "paid" && <p className="mt-3 text-sm font-semibold text-brand-text">{t("enq.paid")} <Link to="/orders" className="font-normal underline">{t("enq.receipt")}</Link></p>}
      {q.paymentStatus === "refunded" && <p className="mt-3 text-sm text-ink-muted">{t("enq.refunded")}</p>}
      {q.status === "declined" && <p className="mt-4 rounded-lg bg-page px-3 py-2 text-sm text-ink-muted">{t("enq.declined")}</p>}
      {q.status === "proposed" && (
        <>
          <p className="mt-4 text-sm text-ink-muted">{t("enq.quoteIntro")}</p>
          {!declining ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => setAsking(true)} disabled={state.busy}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
                <CheckCircle2 size={16} aria-hidden="true" /> {t("enq.accept")}
              </button>
              <button type="button" onClick={() => setDeclining(true)} disabled={state.busy}
                className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-semibold text-ink hover:border-brand-text disabled:opacity-60">
                {t("enq.decline")}
              </button>
            </div>
          ) : (
            <form className="mt-3 space-y-2" onSubmit={(e) => { e.preventDefault(); decide("decline"); }}>
              <label htmlFor="enq-decline" className="block text-sm font-medium text-ink">{t("enq.declineReason")}</label>
              <textarea id="enq-decline" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} rows={2}
                className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-lavender/40" />
              <div className="flex flex-wrap gap-2">
                <button type="submit" disabled={state.busy} className="inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-semibold text-page disabled:opacity-60">{t("enq.declineSend")}</button>
                <button type="button" onClick={() => setDeclining(false)} className="inline-flex min-h-11 items-center rounded-full border border-line px-5 text-sm font-semibold text-ink">{t("enq.cancelKeep")}</button>
              </div>
            </form>
          )}
        </>
      )}
      <ConfirmDialog
        open={asking}
        title={t("enq.acceptTitle")}
        message={t("enq.acceptMessage", { title: q.title, amount: formatTaka(lang, q.amount) })}
        confirmLabel={t("enq.accept")}
        busy={state.busy}
        onConfirm={() => decide("accept")}
        onCancel={() => setAsking(false)}
      />
    </section>
  );
}

// Where the enquiry is, step by step: done steps with their date, the current one, and the target
// dates of the next ones (backend utils/enquiryJourney.js works them out in working days).
function Journey({ enquiry }) {
  const { t, lang } = useLanguage();
  const { steps, cancelled } = enquiry.journey;
  return (
    <section aria-labelledby="enq-journey" className={card}>
      <h2 id="enq-journey" className="flex items-center gap-2 text-base font-semibold text-ink">
        <Route size={17} aria-hidden="true" className="text-brand-text" /> {t("enq.journey")}
      </h2>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {steps.map((s, i) => {
          const stopped = cancelled && s.key === "done";
          const Icon = stopped ? XCircle : s.state === "done" ? CheckCircle2 : s.state === "current" ? CircleDot : s.state === "skipped" ? MinusCircle : Circle;
          const tone = stopped ? "text-danger-text" : s.state === "done" ? "text-success-text" : s.state === "current" ? "text-brand-text" : "text-ink-muted";
          return (
            <li key={s.key} aria-current={s.state === "current" ? "step" : undefined}
              className={`flex gap-2.5 rounded-xl p-2.5 sm:flex-col sm:gap-1.5 ${s.state === "current" ? "bg-brand-soft ring-1 ring-brand/40" : ""}`}>
              <Icon size={20} aria-hidden="true" className={`shrink-0 ${tone}`} />
              <div className="min-w-0">
                <p className={`text-sm font-medium ${s.state === "upcoming" || s.state === "skipped" ? "text-ink-muted" : "text-ink"}`}>
                  <span className="sr-only">{i + 1}. </span>{t(stopped ? "enq.step.cancelled" : `enq.step.${s.key}`)}
                </p>
                <p className="text-xs text-ink-muted">
                  {s.at ? dhaka(lang, s.at)
                    : s.state === "skipped" ? t("enq.step.skipped")
                    : s.expected ? t("enq.step.expected", { date: dhaka(lang, s.expected) })
                    : s.state === "current" ? t("enq.step.now") : ""}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-xs text-ink-muted">{t("enq.journeyHint")}</p>
    </section>
  );
}

// The service's "Get ready" list (the same one as on its service page): the customer ticks what
// they already have, and the team sees it on the case.
const CHECKLIST_ITEMS = [1, 2, 3, 4, 5];
function Checklist({ enquiry, final }) {
  const { t } = useLanguage();
  const [done, setDone] = useState(enquiry.checklistDone || []);
  const [error, setError] = useState("");
  async function toggle(item, on) {
    const before = done;
    setDone(on ? [...done, item].sort() : done.filter((n) => n !== item));
    setError("");
    try {
      const data = await api(`/services/enquiries/${enquiry.reference}/checklist`, { method: "PATCH", body: { item, done: on } });
      setDone(data.checklistDone);
    } catch (err) {
      setDone(before);
      setError(err.message);
    }
  }
  return (
    <section aria-labelledby="enq-checklist" className={card}>
      <h2 id="enq-checklist" className="flex items-center gap-2 text-base font-semibold text-ink">
        <ListChecks size={17} aria-hidden="true" className="text-brand-text" /> {t("enq.checklist")}
      </h2>
      <p className="mt-1 text-xs text-ink-muted">{t("enq.checklistHint")}</p>
      <ul className="mt-3 space-y-1">
        {CHECKLIST_ITEMS.map((n) => (
          <li key={n}>
            <label className="flex min-h-10 cursor-pointer items-start gap-2.5 rounded-lg px-1 py-1.5 text-sm text-ink hover:bg-page">
              <input type="checkbox" checked={done.includes(n)} disabled={final} onChange={(e) => toggle(n, e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-brand" />
              <span className={done.includes(n) ? "text-ink-muted line-through" : ""}>{t(`services.${enquiry.service}.ready${n}`)}</span>
            </label>
          </li>
        ))}
      </ul>
      <p role="status" className="mt-2 text-xs font-medium text-ink-muted">{t("enq.checklistCount", { done: done.length, total: CHECKLIST_ITEMS.length })}</p>
      {error && <p role="alert" className="mt-2 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
    </section>
  );
}

function EnquiryDetail({ reference }) {
  const { t, lang } = useLanguage();
  const [state, setState] = useState({ ref: "", enquiry: null, error: "" });
  const [reply, setReply] = useState("");
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [sending, setSending] = useState({ busy: false, error: "", done: false });
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let ignore = false;
    api(`/services/enquiries/${encodeURIComponent(reference)}`)
      .then((data) => { if (!ignore) setState({ ref: reference, enquiry: data.enquiry, error: "" }); })
      .catch((err) => { if (!ignore) setState({ ref: reference, enquiry: null, error: err.status === 404 ? t("enq.notFound") : err.message }); });
    return () => { ignore = true; };
  }, [reference, t]);

  const setEnquiry = (enquiry) => setState({ ref: reference, enquiry, error: "" });
  const enquiry = state.ref === reference ? state.enquiry : null;
  const back = (
    <Link to="/enquiries" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
      <ArrowLeft size={15} aria-hidden="true" /> {t("enq.back")}
    </Link>
  );

  if (state.ref !== reference) {
    return <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6"><div aria-busy="true" className="h-64 animate-pulse rounded-2xl bg-line/60" /></div>;
  }
  if (!enquiry) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        {back}
        <h1 className="mt-4 text-2xl font-bold text-ink">{reference.toUpperCase()}</h1>
        <p role="alert" className="mt-4 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">{state.error}</p>
      </div>
    );
  }

  const final = FINAL_ENQUIRY_STATUSES.includes(enquiry.status);
  const details = Object.entries(enquiry.details || {}).filter(([, v]) => v);

  async function sendReply(e) {
    e.preventDefault();
    const problem = attachmentProblem(file);
    if (problem) return setSending({ busy: false, error: t(problem), done: false });
    setSending({ busy: true, error: "", done: false });
    try {
      const path = `/services/enquiries/${enquiry.reference}/messages`;
      const data = file ? await sendForm(path, { body: reply.trim() }, file) : await api(path, { method: "POST", body: { body: reply.trim() } });
      setEnquiry(data.enquiry);
      setReply("");
      setFile(null);
      setFileKey((k) => k + 1);
      setSending({ busy: false, error: "", done: true });
    } catch (err) {
      setSending({ busy: false, error: err.message, done: false });
    }
  }

  async function cancel() {
    try {
      const data = await api(`/services/enquiries/${enquiry.reference}/cancel`, { method: "POST" });
      setEnquiry(data.enquiry);
    } catch (err) {
      setSending((s) => ({ ...s, error: err.message }));
    }
    setCancelling(false);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      {back}
      <header className="mt-4 flex flex-wrap items-start gap-4">
        <ServiceIcon kind={enquiry.service} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink-muted">{t(`services.${enquiry.service}.title`)}</p>
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">{enquiry.reference}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
            <Badge tone={statusTone(enquiry.status)}>{t(`enq.status.${enquiry.status}`)}</Badge>
            {enquiry.needsAction && <Badge tone="warm">{t("enq.needsAction")}</Badge>}
            <span>{t("enq.sent", { date: dhaka(lang, enquiry.createdAt) })}</span>
          </div>
        </div>
      </header>

      {!enquiry.firstReplyAt && !final && (
        <p className="mt-4 text-sm text-ink-muted">{t("enq.replyDue", { date: dhaka(lang, enquiry.replyDueAt, true) })}</p>
      )}

      {enquiry.journey && <div className="mt-6"><Journey enquiry={enquiry} /></div>}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-5">
          {enquiry.nextStep && (
            <section aria-labelledby="enq-next" className="rounded-2xl border border-brand/40 bg-brand-soft p-5">
              <h2 id="enq-next" className="text-sm font-semibold uppercase tracking-wide text-brand-text">{t("enq.nextStep")}</h2>
              <p className="mt-2 whitespace-pre-line text-ink">{enquiry.nextStep}</p>
            </section>
          )}

          {enquiry.quote && <Estimate enquiry={enquiry} onChange={setEnquiry} />}

          <section aria-labelledby="enq-messages" className={card}>
            <h2 id="enq-messages" className="flex items-center gap-2 text-base font-semibold text-ink">
              <MessageSquare size={17} aria-hidden="true" className="text-brand-text" /> {t("enq.messages")}
            </h2>
            {enquiry.messages.length === 0 ? (
              <p className="mt-3 text-sm text-ink-muted">{t("enq.noMessages")}</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {enquiry.messages.map((m) => (
                  <li key={m._id} className={`rounded-xl p-3 text-sm ${m.from === "team" ? "mr-6 bg-brand-soft" : "ml-6 bg-page"}`}>
                    <p className="text-xs font-medium text-ink-muted">{m.from === "team" ? t(m.auto ? "enq.autoMessage" : "enq.team") : t("enq.you")} · {dhaka(lang, m.createdAt, true)}</p>
                    <p className="mt-1 whitespace-pre-line break-words text-ink">{m.body}</p>
                    <MessageFile reference={enquiry.reference} message={m} />
                  </li>
                ))}
              </ol>
            )}
            {final ? (
              <p className="mt-4 rounded-lg bg-page px-3 py-2 text-sm text-ink-muted">{t("enq.closedNote")}</p>
            ) : (
              <form className="mt-4 space-y-2" onSubmit={sendReply}>
                <label htmlFor="enq-reply" className="block text-sm font-medium text-ink">{t("enq.reply")}</label>
                <textarea id="enq-reply" value={reply} onChange={(e) => { setReply(e.target.value); if (sending.done) setSending({ busy: false, error: "", done: false }); }}
                  required minLength={2} maxLength={2000} rows={3} aria-describedby="enq-reply-hint"
                  className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-lavender/40" />
                <p id="enq-reply-hint" className="text-xs text-ink-muted">{t("enq.replyHint")}</p>
                <div>
                  <label htmlFor="enq-file" className="block text-sm font-medium text-ink">{t("enq.file")}</label>
                  <input key={fileKey} id="enq-file" type="file" accept={ATTACHMENT_ACCEPT} aria-describedby="enq-file-hint"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="mt-1 block w-full text-sm text-ink-muted file:mr-3 file:min-h-10 file:rounded-lg file:border file:border-line file:bg-surface file:px-3 file:text-ink" />
                  <p id="enq-file-hint" className="mt-1 text-xs text-ink-muted">{t("enq.fileHint")}</p>
                </div>
                {sending.error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{sending.error}</p>}
                {sending.done && <p role="status" className="text-sm text-brand-text">{t("enq.replySent")}</p>}
                <button type="submit" disabled={sending.busy || reply.trim().length < 2}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
                  {sending.busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />} {t("enq.send")}
                </button>
              </form>
            )}
          </section>
        </div>

        <div className="space-y-5">
          {enquiry.service in SERVICE_CHECKLISTS && <Checklist key={enquiry.reference} enquiry={enquiry} final={final} />}

          <section aria-labelledby="enq-progress" className={card}>
            <h2 id="enq-progress" className="text-base font-semibold text-ink">{t("enq.progress")}</h2>
            <ol className="mt-3 space-y-3">
              {enquiry.timeline.map((h, i) => (
                <li key={`${h.status}-${h.at}`} className="flex gap-3 text-sm">
                  <span aria-hidden="true" className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${i === enquiry.timeline.length - 1 ? "bg-brand" : "bg-line"}`} />
                  <div>
                    <p className="font-medium text-ink">{t(`enq.status.${h.status}`)}</p>
                    <p className="text-xs text-ink-muted">{dhaka(lang, h.at, true)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="enq-details" className={card}>
            <h2 id="enq-details" className="text-base font-semibold text-ink">{t("enq.details")}</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {enquiry.option && <div><dt className="text-ink-muted">{t("enq.aboutOption")}</dt><dd className="text-ink">{enquiry.option}</dd></div>}
              {details.map(([key, value]) => (
                <div key={key}><dt className="text-ink-muted">{t(`services.detail.${key}`)}</dt><dd className="text-ink">{value}</dd></div>
              ))}
              {enquiry.country && <div><dt className="text-ink-muted">{t("services.country")}</dt><dd className="text-ink">{enquiry.country}</dd></div>}
            </dl>
            {enquiry.message && <p className="mt-3 whitespace-pre-line break-words rounded-lg bg-page p-3 text-sm text-ink">{enquiry.message}</p>}
          </section>

          {!final && (
            <button type="button" onClick={() => setCancelling(true)} className="text-sm font-medium text-danger-text hover:underline">{t("enq.cancel")}</button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={cancelling}
        title={t("enq.cancelTitle")}
        message={t("enq.cancelMessage", { reference: enquiry.reference })}
        confirmLabel={t("enq.cancelYes")}
        danger
        onConfirm={cancel}
        onCancel={() => setCancelling(false)}
      />
    </div>
  );
}

export default function EnquiriesPage() {
  const { reference } = useParams();
  return reference ? <EnquiryDetail reference={reference} /> : <EnquiryList />;
}
