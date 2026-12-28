import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import NewPostForm from "../components/community/NewPostForm";

// Ask the community a question, or share a success story (Phase 3, task 15).
// /community/new?kind=question|story. Members with a confirmed email address are published at
// once (and taken to their post); other posts wait for our team first.
// The same form also opens in place at the top of the community list.
export default function CommunityNewPage() {
  const [params] = useSearchParams();
  const kind = params.get("kind") === "story" ? "story" : "question";
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [sent, setSent] = useState(false);

  const done = (result) => {
    if (result.published) navigate(`/community/${result.post._id}`);
    else setSent(true);
  };

  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      <Link to={kind === "story" ? "/community?tab=stories" : "/community"} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
        <ArrowLeft size={15} aria-hidden="true" /> {t("community.back")}
      </Link>
      <h1 className="mt-4 text-2xl font-semibold text-ink">{t(`community.new.${kind}`)}</h1>
      <p className="mt-2 text-sm leading-6 text-ink-muted">{t(`community.new.${kind}Intro`)}</p>

      {sent ? (
        <div role="status" className="mt-6 rounded-2xl bg-brand-soft p-5 text-sm text-brand-text">
          <p>{t("community.sent")}</p>
          <Link to="/community?tab=mine" className="mt-3 inline-flex font-semibold underline">{t("community.tab.mine")}</Link>
        </div>
      ) : (
        <div className="mt-6"><NewPostForm kind={kind} onDone={done} /></div>
      )}
    </div>
  );
}
