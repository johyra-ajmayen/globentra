import { Link } from "react-router";
import { GraduationCap, Landmark, Globe, CalendarClock, ArrowRight } from "lucide-react";
import Badge from "./Badge";
import { typeLabels, degreeLabels, fundingLabels, deadlineInfo } from "../lib/opportunityOptions";
import SaveButton from "./SaveButton";
// One icon per opportunity type
const typeIcons = { scholarship: GraduationCap, university: Landmark, destination: Globe };

export default function OpportunityCard({ item }) {
  const TypeIcon = typeIcons[item.type] || Globe;
  const deadline = deadlineInfo(item.deadline);

  return (
    <article className="group relative flex flex-col rounded-2xl border border-line bg-surface p-5 transition hover:border-brand-text/50 hover:shadow-lg focus-within:border-brand-text focus-within:ring-2 focus-within:ring-lavender/50">

      {/* Type and country */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wide text-brand-text">
          <TypeIcon size={14} aria-hidden="true" /> {typeLabels[item.type]}
        </span>
                <span className="flex items-center gap-2 text-ink-muted">
          {item.country}
          <SaveButton opportunityId={item._id} title={item.title} />
        </span>
      </div>

      {/* Title. after:absolute after:inset-0 stretches this one link over the WHOLE card,
          so the entire card is clickable, but keyboards and screen readers still see just one link. */}
      <h3 className="mt-3 text-lg font-semibold leading-snug text-ink">
        <Link to={`/opportunities/${item._id}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none">
          {item.title}
        </Link>
      </h3>
      {item.organization && <p className="mt-1 text-sm text-ink-muted">{item.organization}</p>}

      {/* Funding and degree levels */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {item.fundingType !== "not-applicable" && (
          <Badge tone={item.fundingType === "fully-funded" ? "brand" : "muted"}>
            {fundingLabels[item.fundingType]}
          </Badge>
        )}
        {item.degreeLevels.map((d) => <Badge key={d}>{degreeLabels[d]}</Badge>)}
      </div>

      {/* Deadline row. mt-auto pushes it to the bottom, so every card in a row lines up. */}
      <div className="mt-auto pt-4">
        <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
          <Badge tone={deadline.tone}>
            <CalendarClock size={13} aria-hidden="true" /> {deadline.label}
          </Badge>
          <span className="inline-flex items-center gap-1 text-sm font-medium text-brand-text">
            Details <ArrowRight size={14} aria-hidden="true" className="transition group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
}