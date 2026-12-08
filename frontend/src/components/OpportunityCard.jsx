import { Link } from "react-router";
import { CalendarClock, ArrowRight, ShieldCheck, MapPin } from "lucide-react";
import Badge from "./Badge";
import SaveButton from "./SaveButton";
import TiltCard from "./TiltCard";
import OpportunityVisual from "./OpportunityVisual";
import { flagFor } from "../lib/countries";
import { deadlineInfo } from "../lib/opportunityOptions";
import { useLanguage } from "../context/LanguageContext";

export default function OpportunityCard({ item }) {
  const lang = useLanguage();
  const { t, country } = lang;
  const deadline = deadlineInfo(item.deadline, lang, item.deadlineTimeZone);
  const degrees = item.degreeLevels || [];

  return (
    <TiltCard className="h-full">
      <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition duration-300 hover:border-brand-text/50 hover:shadow-xl focus-within:border-brand-text focus-within:ring-2 focus-within:ring-lavender/50">

        {/* Cover: photo or original illustration */}
        <OpportunityVisual item={item} className="aspect-[16/9]" />

        {/* Type label, on top of the cover */}
        <span className="absolute left-3 top-3 rounded-full bg-surface/95 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-text shadow-sm backdrop-blur-sm">
          {t(`type.${item.type}`)}
        </span>

        {/* Save button. z-10 puts it ABOVE the invisible overlay that makes the whole card clickable. */}
        <div className="absolute right-3 top-3 z-10 rounded-full bg-surface/95 shadow-sm backdrop-blur-sm">
          <SaveButton opportunityId={item._id} title={item.title} />
        </div>

        <div className="flex flex-1 flex-col p-4">
          <p className="flex min-w-0 items-center gap-1.5 text-xs text-ink-muted">
            <span aria-hidden="true">{flagFor(item.country)}</span>
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin size={11} aria-hidden="true" className="shrink-0" />
              <span className="truncate">{[country(item.country), item.organization].filter(Boolean).join(" · ")}</span>
            </span>
          </p>

          {/* The title is the only real link. after:absolute after:inset-0 stretches it over the whole card,
              so the entire card is clickable, but keyboards and screen readers still see just one link. */}
          <h3 className="mt-1 text-lg font-semibold leading-snug text-ink">
            <Link to={`/opportunities/${item._id}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none">
              {item.title}
            </Link>
          </h3>

          {item.description && (
            <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-ink-muted">{item.description}</p>
          )}

          {/* Verification, funding and degree levels */}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {item.verified && (
              <Badge tone="brand"><ShieldCheck size={12} aria-hidden="true" /> {t("card.verified")}</Badge>
            )}
            {item.fundingType && item.fundingType !== "not-applicable" && (
              <Badge tone={item.fundingType === "fully-funded" ? "brand" : "muted"}>{t(`funding.${item.fundingType}`)}</Badge>
            )}
            {degrees.map((d) => <Badge key={d}>{t(`degree.${d}`)}</Badge>)}
          </div>

          {/* Deadline row. mt-auto pushes it to the bottom, so every card in a row lines up. */}
          <div className="mt-auto pt-4">
            <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
              <Badge tone={deadline.tone} title={deadline.title}>
                <CalendarClock size={13} aria-hidden="true" /> {deadline.label}
              </Badge>
              <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-text">
                {t("card.details")} <ArrowRight size={14} aria-hidden="true" className="transition group-hover:translate-x-0.5" />
              </span>
            </div>
          </div>
        </div>
      </article>
    </TiltCard>
  );
}
