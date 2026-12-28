import { useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { usePageTitle } from "../lib/usePageTitle";
import Badge from "../components/Badge";
import AuthorLine from "../components/community/AuthorLine";
import PostThread from "../components/community/PostThread";

// One published community question or success story on its own page (the link people share).
// The text, answers or comments, replies, Helpful and Report all come from PostThread, which the
// community list also uses when a card is tapped open.
export default function CommunityPostPage() {
  const { id } = useParams();
  const { t, country } = useLanguage();
  const [post, setPost] = useState(null);
  usePageTitle(post?.title);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link to={post?.kind === "story" ? "/community?tab=stories" : "/community"} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
        <ArrowLeft size={15} aria-hidden="true" /> {t("community.back")}
      </Link>
      <article className="mt-4 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6">
        {post && (
          <header className="mb-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={post.kind === "story" ? "warm" : "brand"}>{t(`community.kind.${post.kind}`)}</Badge>
              {post.country && <Badge tone="muted">{country(post.country)}</Badge>}
            </div>
            <h1 className="mt-3 text-2xl font-semibold text-ink md:text-3xl">{post.title}</h1>
            <AuthorLine author={post.author} date={post.publishedAt} className="mt-2" />
            {post.programme && <p className="mt-1 text-sm text-ink-muted">{t("community.programme", { programme: post.programme })}</p>}
          </header>
        )}
        <PostThread id={id} onLoaded={setPost} />
      </article>
    </div>
  );
}
