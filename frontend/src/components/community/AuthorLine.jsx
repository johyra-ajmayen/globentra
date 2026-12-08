import { GraduationCap } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

// "Amina R. · [Alumni · studied in Germany] · 3 Dec 2026" under a community post or answer.
// An anonymous author is "A GLOBENTRA member" (and shows no alumni badge).
export default function AuthorLine({ author, date: when, className = "" }) {
  const { t, date, country } = useLanguage();
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted ${className}`}>
      <span className="font-medium text-ink">{author?.name || t("community.member")}</span>
      {author?.alumniOf && (
        <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 font-medium text-brand-text">
          <GraduationCap size={12} aria-hidden="true" /> {t("community.alumni", { country: country(author.alumniOf) })}
        </span>
      )}
      {when && <span>{date(when)}</span>}
    </p>
  );
}
