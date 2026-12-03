import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { Bookmark } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSaved } from "../context/SavedContext";
import { useLanguage } from "../context/LanguageContext";

// variant "icon":   a small round bookmark for cards
// variant "button": a full button with text for the detail page
export default function SaveButton({ opportunityId, title, variant = "icon" }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { isSaved, toggleSaved } = useSaved();
  const navigate = useNavigate();
  const location = useLocation();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  const saved = isSaved(opportunityId);

  const handleClick = async () => {
    // Not logged in: go to the login page. After signing in, we come back to this page.
    if (!user) {
      navigate("/login", { state: { from: location } });
      return;
    }
    setPending(true);
    setFailed(false);
    try {
      await toggleSaved(opportunityId);
    } catch {
      setFailed(true); // SavedContext already undid the change
    }
    setPending(false);
  };

  const label = saved ? t("card.unsave", { title }) : t("card.save", { title });
  const icon = <Bookmark size={variant === "icon" ? 17 : 16} fill={saved ? "currentColor" : "none"} aria-hidden="true" />;

  if (variant === "button") {
    return (
      <div>
        <button
          onClick={handleClick}
          disabled={pending}
          aria-pressed={saved}
          className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${
            saved ? "border-brand-text bg-brand-soft text-brand-text" : "border-line text-ink hover:border-brand-text hover:text-brand-text"
          }`}
        >
          {icon} {saved ? t("card.saved") : t("card.saveForLater")}
        </button>
        {failed && <p role="alert" className="mt-1 text-center text-xs text-danger-text">{t("card.saveFailed")}</p>}
      </div>
    );
  }

  return (
    <button
      onClick={handleClick}
      disabled={pending}
      aria-pressed={saved}
      aria-label={label}
      title={failed ? t("card.saveFailed") : saved ? t("card.saved") : t("card.saveShort")}
      // relative z-10 puts the button ABOVE the card's clickable overlay
      className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full transition disabled:opacity-60 ${
        failed ? "text-danger-text" : saved ? "bg-brand-soft text-brand-text" : "text-ink-muted hover:bg-brand-soft hover:text-brand-text"
      }`}
    >
      {icon}
    </button>
  );
}