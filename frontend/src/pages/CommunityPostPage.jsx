import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { ArrowLeft, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { usePageTitle } from "../lib/usePageTitle";
import Badge from "../components/Badge";
import AuthorLine from "../components/community/AuthorLine";

// One published community question or success story (Phase 3, task 15), with its approved
// answers. Signed-in members can answer a question; the answer appears after an admin checks it.
export default function CommunityPostPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const { t, country } = useLanguage();
  const [state, setState] = useState({ loading: true, post: null, answers: [], error: "" });
  usePageTitle(state.post?.title);

  useEffect(() => {
    let ignore = false;
    api(`/community/${id}`)
      .then((data) => { if (!ignore) setState({ loading: false, post: data.post, answers: data.answers, error: "" }); })
      .catch((err) => { if (!ignore) setState({ loading: false, post: null, answers: [], error: err.message }); });
    return () => { ignore = true; };
  }, [id]);

  const back = (
    <Link to={state.post?.kind === "story" ? "/community?tab=stories" : "/community"} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
      <ArrowLeft size={15} aria-hidden="true" /> {t("community.back")}
    </Link>
  );

  if (state.loading) return <div className="mx-auto max-w-3xl px-6 py-8"><div className="h-64 animate-pulse rounded-2xl bg-line" aria-busy="true" /></div>;
  if (state.error) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-8">
        {back}
        <p role="alert" className="mt-4 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">{state.error}</p>
      </div>
    );
  }

  const { post, answers } = state;
  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      {back}
      <article className="mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brand">{t(`community.kind.${post.kind}`)}</Badge>
          {post.country && <Badge tone="muted">{country(post.country)}</Badge>}
        </div>
        <h1 className="mt-2 text-2xl font-semibold text-ink md:text-3xl">{post.title}</h1>
        <AuthorLine author={post.author} date={post.publishedAt} className="mt-2" />
        {post.programme && <p className="mt-1 text-sm text-ink-muted">{t("community.programme", { programme: post.programme })}</p>}
        {/* Written by a member: shown exactly as written, line breaks kept. */}
        <div className="mt-4 whitespace-pre-line break-words text-sm leading-7 text-ink">{post.body}</div>
      </article>

      {post.kind === "question" && (
        <section aria-labelledby="answers-heading" className="mt-8">
          <h2 id="answers-heading" className="text-lg font-semibold text-ink">{t("community.answersHeading")}</h2>
          {answers.length === 0 && <p className="mt-2 text-sm text-ink-muted">{t("community.noAnswers")}</p>}
          <ul className="mt-3 space-y-3">
            {answers.map((answer) => (
              <li key={answer._id} className="rounded-2xl border border-line bg-surface p-4">
                <AuthorLine author={answer.author} date={answer.publishedAt} />
                <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-ink">{answer.body}</p>
              </li>
            ))}
          </ul>

          {user ? (
            <AnswerForm postId={post._id} />
          ) : (
            <Link to="/login" state={{ from: location }} className="mt-5 inline-flex rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-soft">
              {t("community.signInToAnswer")}
            </Link>
          )}
        </section>
      )}
    </div>
  );
}

function AnswerForm({ postId }) {
  const { t } = useLanguage();
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api(`/community/${postId}/answers`, { method: "POST", body: { body: body.trim(), anonymous } });
      setSent(true);
      setBody("");
      setAnonymous(false);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="mt-6 rounded-2xl border border-line bg-surface p-5">
      <label htmlFor="answer-body" className="block text-sm font-semibold text-ink">{t("community.answerLabel")}</label>
      <p id="answer-hint" className="mt-1 text-xs leading-5 text-ink-muted">{t("community.answerHint")}</p>
      <textarea
        id="answer-body"
        rows={5}
        value={body}
        maxLength={4000}
        onChange={(e) => { setBody(e.target.value); setSent(false); }}
        aria-describedby="answer-hint"
        required
        className="mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40"
      />
      <label className="mt-2 flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="h-4 w-4 accent-brand" />
        {t("community.anonymous")}
      </label>
      {error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
      {sent && <p role="status" className="mt-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-brand-text">{t("community.answerSent")}</p>}
      <button type="submit" disabled={busy || body.trim().length === 0} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
        {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
        {t("community.sendAnswer")}
      </button>
    </form>
  );
}
