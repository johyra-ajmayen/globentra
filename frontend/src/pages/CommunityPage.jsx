import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { MessageCircleQuestion, MessagesSquare, PenLine, Search, Sparkles, ThumbsUp, Trash2, Users } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import Badge from "../components/Badge";
import ConfirmDialog from "../components/ConfirmDialog";
import AuthorLine from "../components/community/AuthorLine";

// Community (Phase 3, task 15): alumni Q&A and success stories from Bangladeshi students.
// ?tab=questions | stories | mine   ?country=Germany   ?q=visa   ?page=2
// Only published posts are listed; "My posts" shows the member's own, with their status.

const TABS = [
  { id: "questions", kind: "question", label: "community.tab.questions" },
  { id: "stories", kind: "story", label: "community.tab.stories" },
  { id: "mine", label: "community.tab.mine", signedIn: true },
];
const STATUS_TONE = { pending: "warm", published: "brand", rejected: "danger" };

export default function CommunityPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [params, setParams] = useSearchParams();
  const tabs = TABS.filter((tab) => !tab.signedIn || user);
  const active = tabs.find((tab) => tab.id === params.get("tab")) || tabs[0];

  const choose = (id) => setParams(id === "questions" ? {} : { tab: id });

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#5B3E96] p-6 text-white shadow-lg shadow-brand/20 sm:p-8">
        <div aria-hidden="true" className="absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
        <div className="relative">
          <p className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-widest text-white/80">
            <Users size={15} aria-hidden="true" /> {t("community.eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t("community.heading")}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85">{t("community.intro")}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {user ? (
              <>
                <Link to="/community/new?kind=question" className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-[#282333] hover:bg-white/90">
                  <MessageCircleQuestion size={16} aria-hidden="true" /> {t("community.ask")}
                </Link>
                <Link to="/community/new?kind=story" className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-white/60 px-4 text-sm font-semibold text-white hover:bg-white/10">
                  <Sparkles size={16} aria-hidden="true" /> {t("community.share")}
                </Link>
              </>
            ) : (
              <Link to="/login" state={{ from: { pathname: "/community" } }} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-[#282333] hover:bg-white/90">
                <PenLine size={16} aria-hidden="true" /> {t("community.signInToPost")}
              </Link>
            )}
          </div>
        </div>
      </section>

      <div role="tablist" aria-label={t("community.tabs")} className="mt-8 flex w-fit flex-wrap gap-1 rounded-xl bg-line p-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            role="tab"
            aria-selected={active.id === tab.id}
            aria-controls={`panel-${tab.id}`}
            onClick={() => choose(tab.id)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${active.id === tab.id ? "bg-surface text-ink shadow-sm" : "text-ink hover:text-brand-text"}`}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${active.id}`} aria-labelledby={`tab-${active.id}`} className="mt-5">
        {active.id === "mine" ? <MyPosts /> : <PostList key={active.kind} kind={active.kind} />}
      </div>
    </div>
  );
}

// The published questions or stories, newest first, with a country filter and pages.
function PostList({ kind }) {
  const { t, n, country: countryName } = useLanguage();
  const [params, setParams] = useSearchParams();
  const country = params.get("country") || "";
  const q = params.get("q") || "";
  const page = Math.max(parseInt(params.get("page")) || 1, 1);
  const [typed, setTyped] = useState(q);
  // "loading" = the last answer is for different filters than the ones on screen now.
  const loadKey = `${kind}|${country}|${q}|${page}`;
  const [result, setResult] = useState({ key: "", data: null, error: "" });

  useEffect(() => {
    let ignore = false;
    const query = new URLSearchParams({ kind, page: String(page) });
    if (country) query.set("country", country);
    if (q) query.set("q", q);
    api(`/community?${query}`)
      .then((data) => { if (!ignore) setResult({ key: loadKey, data, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: loadKey, data: null, error: err.message }); });
    return () => { ignore = true; };
  }, [loadKey, kind, country, q, page]);
  const state = { ...result, loading: result.key !== loadKey };

  const update = (changes) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value); else next.delete(key);
    }
    setParams(next);
  };

  const data = state.data;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
      <form role="search" onSubmit={(e) => { e.preventDefault(); update({ q: typed.trim(), page: "" }); }} className="flex min-w-0 flex-1 basis-64 items-center gap-2">
        <label htmlFor="community-search" className="sr-only">{t("community.searchLabel")}</label>
        <div className="relative min-w-0 flex-1">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input id="community-search" type="search" value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={100} placeholder={t("community.searchPlaceholder")}
            className="w-full rounded-full border border-line bg-surface py-2 pl-9 pr-3 text-sm text-ink focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-lavender/40" />
        </div>
        <button type="submit" className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">{t("community.search")}</button>
      </form>
      {data?.countries?.length > 0 && (
        <div className="flex items-center gap-2">
          <label htmlFor="community-country" className="text-sm font-medium text-ink">{t("community.country")}</label>
          <select
            id="community-country"
            value={country}
            onChange={(e) => update({ country: e.target.value, page: "" })}
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-sm text-ink focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-lavender/40"
          >
            <option value="">{t("community.allCountries")}</option>
            {data.countries.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
          </select>
        </div>
      )}
      </div>

      {state.loading && !data && <div className="space-y-3" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-line" />)}</div>}
      {state.error && <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">{state.error}</p>}
      {data && data.posts.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line px-5 py-10 text-center text-sm text-ink-muted">{q ? t("community.noResults", { q }) : t(`community.empty.${kind}`)}</p>
      )}

      {data && data.posts.length > 0 && (
        <ul className="space-y-3" aria-busy={state.loading}>
          {data.posts.map((post) => (
            <li key={post._id} className="rounded-2xl border border-line bg-surface p-5 transition hover:border-brand-text/50 hover:shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                {post.country && <Badge tone="muted">{countryName(post.country)}</Badge>}
                {post.programme && <span className="text-xs text-ink-muted">{t("community.programme", { programme: post.programme })}</span>}
              </div>
              <h2 className="mt-2 text-base font-semibold text-ink">
                <Link to={`/community/${post._id}`} className="hover:text-brand-text">{post.title}</Link>
              </h2>
              <p className="mt-1 text-sm leading-6 text-ink-muted">{post.excerpt}</p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <AuthorLine author={post.author} date={post.publishedAt} />
                <span className="flex items-center gap-3 text-xs text-ink-muted">
                  {post.helpfulCount > 0 && (
                    <span className="inline-flex items-center gap-1"><ThumbsUp size={13} aria-hidden="true" /> {t("community.helpfulCount", { n: n(post.helpfulCount) })}</span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <MessagesSquare size={13} aria-hidden="true" />
                    {kind === "question"
                      ? post.answerCount === 0 ? t("community.noAnswers") : post.answerCount === 1 ? t("community.answerCountOne") : t("community.answerCount", { n: n(post.answerCount) })
                      : post.answerCount === 0 ? t("community.noComments") : post.answerCount === 1 ? t("community.commentCountOne") : t("community.commentCount", { n: n(post.answerCount) })}
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm">
          <p className="text-ink-muted">{t("community.pageOf", { page: n(data.page), pages: n(data.pages) })}</p>
          <div className="flex gap-2">
            <button onClick={() => update({ page: String(page - 1) })} disabled={page <= 1} className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium text-ink hover:bg-brand-soft disabled:opacity-50">{t("community.prev")}</button>
            <button onClick={() => update({ page: String(page + 1) })} disabled={page >= data.pages} className="rounded-lg border border-line bg-surface px-3 py-1.5 font-medium text-ink hover:bg-brand-soft disabled:opacity-50">{t("community.next")}</button>
          </div>
        </div>
      )}
    </div>
  );
}

// The member's own posts and answers, with their review status (and the reason if not published).
function MyPosts() {
  const { t, date } = useLanguage();
  const [state, setState] = useState({ loading: true, posts: [], answers: [], error: "" });
  const [target, setTarget] = useState(null); // { type: "posts" | "answers", id }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let ignore = false;
    api("/community/mine")
      .then((data) => { if (!ignore) setState({ loading: false, posts: data.posts, answers: data.answers, error: "" }); })
      .catch((err) => { if (!ignore) setState((s) => ({ ...s, loading: false, error: err.message })); });
    return () => { ignore = true; };
  }, []);

  async function remove() {
    setBusy(true);
    try {
      await api(`/community/mine/${target.type}/${target.id}`, { method: "DELETE" });
      setState((s) => ({ ...s, [target.type]: s[target.type].filter((item) => item._id !== target.id) }));
    } catch (err) {
      setState((s) => ({ ...s, error: err.message }));
    }
    setBusy(false);
    setTarget(null);
  }

  const status = (item) => (
    <>
      <Badge tone={STATUS_TONE[item.status]}>{t(`community.status.${item.status}`)}</Badge>
      {item.status === "rejected" && item.rejectReason && <p className="mt-1 text-xs text-ink-muted">{t("community.reason", { reason: item.rejectReason })}</p>}
    </>
  );
  const deleteButton = (type, item) => (
    <button
      onClick={() => setTarget({ type, id: item._id })}
      aria-label={`${t("common.delete")}: ${item.title || item.post?.title || ""}`}
      className="rounded-lg p-1.5 text-ink-muted hover:bg-danger-bg hover:text-danger-text"
    >
      <Trash2 size={15} aria-hidden="true" />
    </button>
  );

  if (state.loading) return <div className="h-40 animate-pulse rounded-2xl bg-line" aria-busy="true" />;
  return (
    <div className="space-y-6">
      {state.error && <p role="alert" className="rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">{state.error}</p>}
      {state.posts.length === 0 && state.answers.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line px-5 py-10 text-center text-sm text-ink-muted">{t("community.mine.empty")}</p>
      )}
      {state.posts.length > 0 && (
        <section aria-labelledby="mine-posts">
          <h2 id="mine-posts" className="text-sm font-semibold text-ink">{t("community.mine.posts")}</h2>
          <ul className="mt-2 space-y-2">
            {state.posts.map((post) => (
              <li key={post._id} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4">
                <div className="min-w-0">
                  <p className="text-xs text-ink-muted">{t(`community.kind.${post.kind}`)} · {date(post.createdAt)}</p>
                  <p className="mt-0.5 text-sm font-semibold text-ink">
                    {post.status === "published" ? <Link to={`/community/${post._id}`} className="hover:text-brand-text">{post.title}</Link> : post.title}
                  </p>
                  <div className="mt-1.5">{status(post)}</div>
                </div>
                {deleteButton("posts", post)}
              </li>
            ))}
          </ul>
        </section>
      )}
      {state.answers.length > 0 && (
        <section aria-labelledby="mine-answers">
          <h2 id="mine-answers" className="text-sm font-semibold text-ink">{t("community.mine.answers")}</h2>
          <ul className="mt-2 space-y-2">
            {state.answers.map((answer) => (
              <li key={answer._id} className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface p-4">
                <div className="min-w-0">
                  <p className="text-xs text-ink-muted">
                    {answer.post?.published ? <Link to={`/community/${answer.post._id}`} className="hover:text-brand-text">{t("community.answerTo", { title: answer.post.title })}</Link> : t("community.answerTo", { title: answer.post?.title || "" })}
                  </p>
                  <p className="mt-0.5 text-sm text-ink">{answer.excerpt}</p>
                  <div className="mt-1.5">{status(answer)}</div>
                </div>
                {deleteButton("answers", answer)}
              </li>
            ))}
          </ul>
        </section>
      )}
      <ConfirmDialog
        open={Boolean(target)}
        busy={busy}
        danger
        title={t("community.deleteTitle")}
        message={t("community.deleteMessage")}
        confirmLabel={t("common.delete")}
        onConfirm={remove}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}
