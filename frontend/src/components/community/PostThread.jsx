import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { ChevronDown, ChevronUp, Flag, Link2, Loader2, MessageSquareReply, PenLine, ThumbsUp } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import ConfirmDialog from "../ConfirmDialog";
import AuthorLine from "./AuthorLine";

// One community question or success story, opened: its text, then its answers (questions) or
// comments (stories), each with its replies. Everything works by tapping, without leaving the page:
//   - "Write an answer…" opens the answer box;
//   - "Reply" under any answer or reply opens a reply box in that thread;
//   - "View 2 replies" folds a thread open (and "Hide replies" closes it);
//   - Most helpful / Newest / Oldest sorts the answers.
// Used on the post's own page (/community/:id) and inside a card of the community list
// (compact: the card already shows the title, so only the text is repeated here).

const REPORT_REASONS = ["spam", "rude", "wrong", "private", "other"];
const SORTS = ["helpful", "newest", "oldest"];
const byDate = (a, b) => new Date(a.publishedAt) - new Date(b.publishedAt);

// Puts the answers in order and gives each one its replies (oldest first, like a chat).
function threadsOf(answers, sort) {
  const top = answers.filter((a) => !a.parent).map((a) => ({ ...a, replies: answers.filter((r) => r.parent === a._id).sort(byDate) }));
  if (sort === "newest") return top.sort((a, b) => byDate(b, a));
  if (sort === "oldest") return top.sort(byDate);
  return top.sort((a, b) => (b.helpfulCount || 0) - (a.helpfulCount || 0) || byDate(a, b));
}

export default function PostThread({ id, compact = false, startWriting = false, onLoaded }) {
  const { user } = useAuth();
  const location = useLocation();
  const { t } = useLanguage();
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({ key: -1, post: null, answers: [], error: "" });
  const [reporting, setReporting] = useState(null); // { type: "posts" | "answers", id }
  const [notice, setNotice] = useState("");
  const [fresh, setFresh] = useState(""); // the answer or reply just posted: highlighted once
  const [sort, setSort] = useState(null);
  const headingId = useId();

  useEffect(() => {
    let ignore = false;
    api(`/community/${id}`)
      .then((data) => {
        if (ignore) return;
        setState({ key: reloadKey, post: data.post, answers: data.answers, error: "" });
        onLoaded?.(data.post, data.answers); // a state setter on the post page, so it never changes
      })
      .catch((err) => { if (!ignore) setState({ key: reloadKey, post: null, answers: [], error: err.message }); });
    return () => { ignore = true; };
  }, [id, reloadKey, onLoaded]);

  if (!state.post && !state.error) {
    return <div aria-busy="true" className="space-y-2">{[0, 1].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-line" />)}</div>;
  }
  if (state.error) return <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">{state.error}</p>;

  const { post, answers } = state;
  const isStory = post.kind === "story";
  const order = sort || (isStory ? "oldest" : "helpful");
  const threads = threadsOf(answers, order);
  const Heading = compact ? "h3" : "h2";
  // After posting: show it (or say it is waiting for a check), and load the thread again.
  const sent = (result, inThread = false) => {
    setNotice(result.published || inThread ? "" : t("community.answerSent"));
    setFresh(result.published ? result.answer?._id || "" : "");
    setReloadKey((k) => k + 1);
  };

  return (
    <div>
      <div className="whitespace-pre-line break-words text-[15px] leading-7 text-ink">{post.body}</div>
      <Actions item={post} type="posts" user={user} onReport={() => setReporting({ type: "posts", id: post._id })} share className="mt-4 border-t border-line pt-3" />

      {notice && <p role="status" className="mt-4 rounded-lg bg-brand-soft px-3 py-2 text-sm font-medium text-ink">{notice}</p>}

      <section aria-labelledby={headingId} className={compact ? "mt-5" : "mt-8"}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Heading id={headingId} className={`${compact ? "text-base" : "text-lg"} font-semibold text-ink`}>
            {t(isStory ? "community.commentsHeading" : "community.answersHeading")}
            {threads.length > 0 && <span className="ml-2 text-sm font-normal text-ink-muted">({threads.length})</span>}
          </Heading>
          {threads.length > 1 && (
            <div role="group" aria-label={t("community.sort.label")} className="flex gap-1 rounded-full bg-line p-0.5">
              {SORTS.map((s) => (
                <button key={s} type="button" aria-pressed={order === s} onClick={() => setSort(s)}
                  className={`min-h-8 rounded-full px-3 text-xs font-semibold transition ${order === s ? "bg-surface text-ink shadow-sm" : "text-ink-muted hover:text-ink"}`}>
                  {t(`community.sort.${s}`)}
                </button>
              ))}
            </div>
          )}
        </div>

        {user ? (
          <Composer postId={post._id} isStory={isStory} collapsible={compact} startOpen={!compact || startWriting} onSent={sent} />
        ) : (
          <Link to="/login" state={{ from: location }} className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:bg-brand-soft">
            <PenLine size={15} aria-hidden="true" /> {t(isStory ? "community.signInToComment" : "community.signInToAnswer")}
          </Link>
        )}

        {threads.length === 0 && <p className="mt-3 text-sm text-ink-muted">{t(isStory ? "community.noComments" : "community.noAnswers")}</p>}
        <ul className="mt-3 space-y-3">
          {threads.map((answer) => (
            <Thread key={answer._id} postId={post._id} answer={answer} user={user} fresh={fresh} onReport={setReporting} onSent={sent} />
          ))}
        </ul>
      </section>

      <ReportDialog target={reporting} onClose={() => setReporting(null)} onSent={(message) => { setReporting(null); setNotice(message); }} />
    </div>
  );
}

// One answer with its replies. Replies are folded away ("View 2 replies") until tapped; the
// thread opens by itself when you reply, or when the newest post is in it.
function Thread({ postId, answer, user, fresh, onReport, onSent }) {
  const { t, n } = useLanguage();
  const count = answer.replies.length;
  const hasFresh = answer.replies.some((r) => r._id === fresh);
  const [open, setOpen] = useState(false);
  const [replyTo, setReplyTo] = useState(null); // { name, mention } while the reply box is open
  const [waiting, setWaiting] = useState(false); // my reply is waiting for a check
  const showReplies = open || hasFresh;
  const name = answer.author.name || t("community.member");
  const repliesId = `replies-${answer._id}`;

  const startReply = (item) => {
    const who = item.author.name || t("community.member");
    // Replying to a reply: the thread stays one level deep, so the reply starts with "@Name".
    setReplyTo({ name: who, mention: item._id === answer._id || !item.author.name ? "" : `@${item.author.name} ` });
    setOpen(true);
  };

  return (
    <li className="rounded-2xl border border-line bg-surface p-4">
      <Item item={answer} user={user} fresh={fresh} onReport={onReport} onReply={user ? () => startReply(answer) : null} />
      {count > 0 && (
        <button type="button" onClick={() => setOpen(!showReplies)} aria-expanded={showReplies} aria-controls={repliesId}
          className="mt-2 inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold text-brand-text hover:bg-brand-soft">
          {showReplies ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
          {showReplies ? t("community.hideReplies") : count === 1 ? t("community.viewRepliesOne") : t("community.viewReplies", { n: n(count) })}
        </button>
      )}
      {count > 0 && showReplies && (
        <ul id={repliesId} className="mt-2 space-y-3 border-l-2 border-brand-soft pl-4" aria-label={t("community.repliesTo", { name })}>
          {answer.replies.map((reply) => (
            <li key={reply._id}>
              <Item item={reply} user={user} fresh={fresh} onReport={onReport} onReply={user ? () => startReply(reply) : null} />
            </li>
          ))}
        </ul>
      )}
      {replyTo && (
        <ReplyBox key={replyTo.name + replyTo.mention} postId={postId} parentId={answer._id} replyTo={replyTo}
          onCancel={() => setReplyTo(null)} onSent={(result) => { setReplyTo(null); setOpen(true); setWaiting(!result.published); onSent(result, true); }} />
      )}
      {waiting && <p role="status" className="mt-3 rounded-lg bg-brand-soft px-3 py-2 text-sm font-medium text-ink">{t("community.answerSent")}</p>}
    </li>
  );
}

// One answer or reply: who, what, and its Helpful / Reply / Report buttons.
function Item({ item, user, fresh, onReport, onReply }) {
  const ref = useRef(null);
  const isFresh = item._id === fresh;
  useEffect(() => { if (isFresh) ref.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); }, [isFresh]);
  return (
    <div ref={ref} className={`rounded-xl transition ${isFresh ? "-m-2 bg-brand-soft p-2" : ""}`}>
      <AuthorLine author={item.author} date={item.publishedAt} />
      <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-ink">{item.body}</p>
      <Actions item={item} type="answers" user={user} onReport={() => onReport({ type: "answers", id: item._id })} onReply={onReply} className="mt-1.5" />
    </div>
  );
}

// Helpful (with its count), Reply, Copy link and Report. Your own posts show the count only;
// visitors see the count. Exported for the cards of the community list.
export function Actions({ item, type, user, onReport, onReply, share = false, className = "" }) {
  const { t, n } = useLanguage();
  const [helpful, setHelpful] = useState({ count: item.helpfulCount || 0, mine: Boolean(item.helpedByMe) });
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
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

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/community/${item._id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // the browser did not allow it; nothing to do
    }
  }

  const label = helpful.count ? t("community.helpfulCount", { n: n(helpful.count) }) : t("community.helpful");
  const chip = "inline-flex min-h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition sm:px-3";
  return (
    <div className={`flex flex-wrap items-center gap-0.5 sm:gap-1 ${className}`}>
      {canReact ? (
        <button type="button" onClick={toggle} disabled={busy} aria-pressed={helpful.mine}
          className={`${chip} disabled:opacity-60 ${helpful.mine ? "bg-brand text-white" : "text-ink-muted hover:bg-brand-soft hover:text-brand-text"}`}>
          <ThumbsUp size={14} aria-hidden="true" /> {label}
        </button>
      ) : helpful.count > 0 && (
        <span className="inline-flex items-center gap-1.5 px-3 text-xs text-ink-muted"><ThumbsUp size={14} aria-hidden="true" /> {label}</span>
      )}
      {onReply && (
        <button type="button" onClick={onReply} className={`${chip} text-brand-text hover:bg-brand-soft`}>
          <MessageSquareReply size={14} aria-hidden="true" /> {t("community.reply")}
        </button>
      )}
      {share && (
        <button type="button" onClick={copyLink} className={`${chip} text-ink-muted hover:bg-brand-soft hover:text-brand-text`}>
          <Link2 size={14} aria-hidden="true" /> {copied ? t("community.linkCopied") : t("community.copyLink")}
        </button>
      )}
      {canReact && onReport && (
        <button type="button" onClick={onReport} className={`${chip} text-ink-muted hover:bg-danger-bg hover:text-danger-text`}>
          <Flag size={13} aria-hidden="true" /> {t("community.report")}
        </button>
      )}
    </div>
  );
}

// The reply box of a thread; a reply to anyone in the thread joins it.
function ReplyBox({ postId, parentId, replyTo, onCancel, onSent }) {
  const { t } = useLanguage();
  const [body, setBody] = useState(replyTo.mention);
  const [state, setState] = useState({ busy: false, error: "" });
  const id = useId();

  async function send(e) {
    e.preventDefault();
    setState({ busy: true, error: "" });
    try {
      const result = await api(`/community/${postId}/answers`, { method: "POST", body: { body: body.trim(), parent: parentId } });
      onSent(result);
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  }

  return (
    <form onSubmit={send} className="mt-3 rounded-xl bg-page p-3">
      <label htmlFor={id} className="text-xs font-semibold text-ink">{t("community.replyLabel", { name: replyTo.name })}</label>
      <textarea id={id} rows={3} maxLength={4000} required value={body} onChange={(e) => setBody(e.target.value)} autoFocus
        className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40" />
      {state.error && <p role="alert" className="mt-1 text-xs text-danger-text">{state.error}</p>}
      <div className="mt-2 flex gap-2">
        <button type="submit" disabled={state.busy || body.trim().length < 2} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {state.busy && <Loader2 size={13} className="animate-spin" aria-hidden="true" />} {t("community.sendReply")}
        </button>
        <button type="button" onClick={onCancel} className="min-h-9 rounded-full px-4 text-xs font-semibold text-ink-muted hover:bg-line">{t("common.cancel")}</button>
      </div>
    </form>
  );
}

// A new answer (question) or comment (story). In a list card it starts as a one-line
// "Write an answer…" button that opens the box when tapped.
function Composer({ postId, isStory, collapsible, startOpen, onSent }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(startOpen);
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const id = useId();

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await api(`/community/${postId}/answers`, { method: "POST", body: { body: body.trim(), anonymous } });
      setBody("");
      setAnonymous(false);
      if (collapsible) setOpen(false);
      onSent(result);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="mt-3 flex min-h-11 w-full items-center gap-2 rounded-full border border-line bg-page px-4 text-left text-sm text-ink-muted hover:border-brand-text hover:text-ink">
        <PenLine size={15} aria-hidden="true" /> {t(isStory ? "community.writeComment" : "community.writeAnswer")}
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="mt-3 rounded-2xl border border-line bg-surface p-4">
      <label htmlFor={id} className="block text-sm font-semibold text-ink">{t(isStory ? "community.commentLabel" : "community.answerLabel")}</label>
      <p id={`${id}-hint`} className="mt-1 text-xs leading-5 text-ink-muted">{t("community.answerHint")}</p>
      <textarea id={id} rows={4} value={body} maxLength={4000} onChange={(e) => setBody(e.target.value)} aria-describedby={`${id}-hint`} required
        autoFocus={collapsible}
        className="mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40" />
      <label className="mt-2 flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="h-4 w-4 accent-brand" />
        {t("community.anonymous")}
      </label>
      {error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" disabled={busy || body.trim().length === 0} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          {t(isStory ? "community.sendComment" : "community.sendAnswer")}
        </button>
        {collapsible && (
          <button type="button" onClick={() => { setOpen(false); setError(""); }} className="min-h-10 rounded-full px-4 text-sm font-semibold text-ink-muted hover:bg-line">{t("common.cancel")}</button>
        )}
      </div>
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
              {REPORT_REASONS.map((r) => (
                <label key={r} className="flex items-center gap-2 text-sm text-ink">
                  <input type="radio" name="report-reason" value={r} checked={reason === r} onChange={() => setReason(r)} className="accent-brand" />
                  {t(`community.report.${r}`)}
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
