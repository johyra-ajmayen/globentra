import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { ArrowLeft, Flag, Loader2, MessageSquareReply, ThumbsUp } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { usePageTitle } from "../lib/usePageTitle";
import Badge from "../components/Badge";
import ConfirmDialog from "../components/ConfirmDialog";
import AuthorLine from "../components/community/AuthorLine";

// One published community question or success story, with its answers (questions) or comments
// (stories), and the replies under each. Signed-in members can answer or comment, reply, mark
// things "helpful" and report them. Members with a confirmed email address are published at
// once; other answers appear after our team checks them.

const REPORT_REASONS = ["spam", "rude", "wrong", "private", "other"];

export default function CommunityPostPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const { t, country } = useLanguage();
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({ key: -1, post: null, answers: [], error: "" });
  const [reporting, setReporting] = useState(null); // { type: "posts" | "answers", id }
  const [notice, setNotice] = useState("");
  usePageTitle(state.post?.title);
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let ignore = false;
    api(`/community/${id}`)
      .then((data) => { if (!ignore) setState({ key: reloadKey, post: data.post, answers: data.answers, error: "" }); })
      .catch((err) => { if (!ignore) setState({ key: reloadKey, post: null, answers: [], error: err.message }); });
    return () => { ignore = true; };
  }, [id, reloadKey]);

  const back = (
    <Link to={state.post?.kind === "story" ? "/community?tab=stories" : "/community"} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
      <ArrowLeft size={15} aria-hidden="true" /> {t("community.back")}
    </Link>
  );

  if (!state.post && !state.error) return <div className="mx-auto max-w-3xl px-6 py-8"><div className="h-64 animate-pulse rounded-2xl bg-line" aria-busy="true" /></div>;
  if (state.error) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-8">
        {back}
        <p role="alert" className="mt-4 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">{state.error}</p>
      </div>
    );
  }

  const { post, answers } = state;
  const isStory = post.kind === "story";
  // Top-level answers, each with its replies (oldest first, as the server sends them).
  const threads = answers.filter((a) => !a.parent).map((a) => ({ ...a, replies: answers.filter((r) => r.parent === a._id) }));
  const signIn = (
    <Link to="/login" state={{ from: location }} className="mt-5 inline-flex rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-soft">
      {t(isStory ? "community.signInToComment" : "community.signInToAnswer")}
    </Link>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      {back}
      <article className="mt-4 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={isStory ? "warm" : "brand"}>{t(`community.kind.${post.kind}`)}</Badge>
          {post.country && <Badge tone="muted">{country(post.country)}</Badge>}
        </div>
        <h1 className="mt-3 text-2xl font-semibold text-ink md:text-3xl">{post.title}</h1>
        <AuthorLine author={post.author} date={post.publishedAt} className="mt-2" />
        {post.programme && <p className="mt-1 text-sm text-ink-muted">{t("community.programme", { programme: post.programme })}</p>}
        {/* Written by a member: shown exactly as written, line breaks kept. */}
        <div className="mt-4 whitespace-pre-line break-words text-[15px] leading-7 text-ink">{post.body}</div>
        <Actions item={post} type="posts" user={user} onReport={() => setReporting({ type: "posts", id: post._id })} className="mt-5 border-t border-line pt-3" />
      </article>

      {notice && <p role="status" className="mt-4 rounded-lg bg-brand-soft px-3 py-2 text-sm font-medium text-ink">{notice}</p>}

      <section aria-labelledby="answers-heading" className="mt-8">
        <h2 id="answers-heading" className="text-lg font-semibold text-ink">
          {t(isStory ? "community.commentsHeading" : "community.answersHeading")}
          {threads.length > 0 && <span className="ml-2 text-sm font-normal text-ink-muted">({threads.length})</span>}
        </h2>
        {threads.length === 0 && <p className="mt-2 text-sm text-ink-muted">{t(isStory ? "community.noComments" : "community.noAnswers")}</p>}
        <ul className="mt-3 space-y-3">
          {threads.map((answer) => (
            <li key={answer._id} className="rounded-2xl border border-line bg-surface p-4">
              <AnswerBody answer={answer} user={user} onReport={setReporting} />
              {answer.replies.length > 0 && (
                <ul className="mt-3 space-y-3 border-l-2 border-brand-soft pl-4" aria-label={t("community.repliesTo", { name: answer.author.name || t("community.member") })}>
                  {answer.replies.map((reply) => (
                    <li key={reply._id}><AnswerBody answer={reply} user={user} onReport={setReporting} /></li>
                  ))}
                </ul>
              )}
              {user && <ReplyBox postId={post._id} answer={answer} onSent={(published) => { setNotice(published ? "" : t("community.answerSent")); reload(); }} />}
            </li>
          ))}
        </ul>

        {user ? (
          <AnswerForm postId={post._id} isStory={isStory} onSent={(published) => { setNotice(published ? "" : t("community.answerSent")); reload(); }} />
        ) : signIn}
      </section>

      <ReportDialog target={reporting} onClose={() => setReporting(null)} onSent={(message) => { setReporting(null); setNotice(message); }} />
    </div>
  );
}

// One answer or reply: who, what, and its Helpful / Report buttons.
function AnswerBody({ answer, user, onReport }) {
  return (
    <div>
      <AuthorLine author={answer.author} date={answer.publishedAt} />
      <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-ink">{answer.body}</p>
      <Actions item={answer} type="answers" user={user} onReport={() => onReport({ type: "answers", id: answer._id })} className="mt-2" />
    </div>
  );
}

// Helpful (with its count) and Report. Your own posts show the count only; visitors see the count.
function Actions({ item, type, user, onReport, className = "" }) {
  const { t, n } = useLanguage();
  const [helpful, setHelpful] = useState({ count: item.helpfulCount || 0, mine: Boolean(item.helpedByMe) });
  const [busy, setBusy] = useState(false);
  const canReact = user && !item.mine;

  async function toggle() {
    setBusy(true);
    try {
      const result = await api(`/community/${type}/${item._id}/helpful`, { method: "POST" });
      setHelpful({ count: result.helpfulCount, mine: result.helpedByMe });
    } catch {
      // nothing changes; the button stays as it was
    }
    setBusy(false);
  }

  const label = helpful.count ? t("community.helpfulCount", { n: n(helpful.count) }) : t("community.helpful");
  return (
    <div className={`flex flex-wrap items-center gap-1 ${className}`}>
      {canReact ? (
        <button type="button" onClick={toggle} disabled={busy} aria-pressed={helpful.mine}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition disabled:opacity-60 ${helpful.mine ? "bg-brand text-white" : "text-ink-muted hover:bg-brand-soft hover:text-brand-text"}`}>
          <ThumbsUp size={14} aria-hidden="true" /> {label}
        </button>
      ) : helpful.count > 0 && (
        <span className="inline-flex items-center gap-1.5 px-3 text-xs text-ink-muted"><ThumbsUp size={14} aria-hidden="true" /> {label}</span>
      )}
      {canReact && (
        <button type="button" onClick={onReport} className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-ink-muted hover:bg-danger-bg hover:text-danger-text">
          <Flag size={13} aria-hidden="true" /> {t("community.report")}
        </button>
      )}
    </div>
  );
}

// "Reply" under an answer: opens a small form; a reply to anyone in the thread joins it.
function ReplyBox({ postId, answer, onSent }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [state, setState] = useState({ busy: false, error: "" });
  const name = answer.author.name || t("community.member");
  const id = `reply-${answer._id}`;

  async function send(e) {
    e.preventDefault();
    setState({ busy: true, error: "" });
    try {
      const result = await api(`/community/${postId}/answers`, { method: "POST", body: { body: body.trim(), parent: answer._id } });
      setBody("");
      setOpen(false);
      setState({ busy: false, error: "" });
      onSent(result.published);
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-brand-text hover:bg-brand-soft">
        <MessageSquareReply size={14} aria-hidden="true" /> {t("community.reply")}
      </button>
    );
  }
  return (
    <form onSubmit={send} className="mt-3 rounded-xl bg-page p-3">
      <label htmlFor={id} className="text-xs font-semibold text-ink">{t("community.replyLabel", { name })}</label>
      <textarea id={id} rows={3} maxLength={4000} required value={body} onChange={(e) => setBody(e.target.value)} autoFocus
        className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40" />
      {state.error && <p role="alert" className="mt-1 text-xs text-danger-text">{state.error}</p>}
      <div className="mt-2 flex gap-2">
        <button type="submit" disabled={state.busy || body.trim().length < 2} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {state.busy && <Loader2 size={13} className="animate-spin" aria-hidden="true" />} {t("community.sendReply")}
        </button>
        <button type="button" onClick={() => { setOpen(false); setBody(""); }} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-ink-muted hover:bg-line">{t("common.cancel")}</button>
      </div>
    </form>
  );
}

// A new answer (question) or comment (story).
function AnswerForm({ postId, isStory, onSent }) {
  const { t } = useLanguage();
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await api(`/community/${postId}/answers`, { method: "POST", body: { body: body.trim(), anonymous } });
      setBody("");
      setAnonymous(false);
      onSent(result.published);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="mt-6 rounded-2xl border border-line bg-surface p-5">
      <label htmlFor="answer-body" className="block text-sm font-semibold text-ink">{t(isStory ? "community.commentLabel" : "community.answerLabel")}</label>
      <p id="answer-hint" className="mt-1 text-xs leading-5 text-ink-muted">{t("community.answerHint")}</p>
      <textarea
        id="answer-body"
        rows={4}
        value={body}
        maxLength={4000}
        onChange={(e) => setBody(e.target.value)}
        aria-describedby="answer-hint"
        required
        className="mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40"
      />
      <label className="mt-2 flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="h-4 w-4 accent-brand" />
        {t("community.anonymous")}
      </label>
      {error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
      <button type="submit" disabled={busy || body.trim().length === 0} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
        {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
        {t(isStory ? "community.sendComment" : "community.sendAnswer")}
      </button>
    </form>
  );
}

// "Report this?": a reason and an optional note. The writer never sees who reported it.
function ReportDialog({ target, onClose, onSent }) {
  const { t } = useLanguage();
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState({ busy: false, error: "" });
  const close = () => { setReason(""); setNote(""); setState({ busy: false, error: "" }); onClose(); };

  async function send() {
    if (!reason) { setState({ busy: false, error: t("community.reportChoose") }); return; }
    setState({ busy: true, error: "" });
    try {
      await api(`/community/${target.type}/${target.id}/report`, { method: "POST", body: { reason, note: note.trim() } });
      setReason(""); setNote(""); setState({ busy: false, error: "" });
      onSent(t("community.reported"));
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  }

  return (
    <ConfirmDialog
      open={Boolean(target)}
      title={t("community.reportTitle")}
      message={
        <>
          {t("community.reportIntro")}
          <fieldset className="mt-3">
            <legend className="text-sm font-medium text-ink">{t("community.reportReason")}</legend>
            <div className="mt-1 space-y-1">
              {REPORT_REASONS.map((id) => (
                <label key={id} className="flex items-center gap-2 text-sm text-ink">
                  <input type="radio" name="report-reason" value={id} checked={reason === id} onChange={() => setReason(id)} className="accent-brand" />
                  {t(`community.report.${id}`)}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="mt-3 block text-sm font-medium text-ink">{t("community.reportNote")}
            <input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink" />
          </label>
          {state.error && <p role="alert" className="mt-2 text-sm text-danger-text">{state.error}</p>}
        </>
      }
      confirmLabel={t("community.reportSend")}
      danger
      busy={state.busy}
      onConfirm={send}
      onCancel={close}
    />
  );
}
