import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ExternalLink, CalendarClock, ShieldCheck } from "lucide-react";
import { api } from "../lib/api";
import Badge from "../components/Badge";
import SaveButton from "../components/SaveButton";
import {
  typeLabels, degreeLabels, fundingLabels, formatDate, deadlineInfo, isClosed,
} from "../lib/opportunityOptions";

// One row in the "Key facts" box
function Fact({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2.5 text-sm">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right font-medium text-ink">{children}</dd>
    </div>
  );
}

export default function OpportunityDetail() {
  const { id } = useParams(); // the id from the address

  // The answer remembers which id it belongs to (same idea as the Explorer page)
  const [result, setResult] = useState({ id: null, item: null, error: "" });
  const loading = result.id !== id;

  useEffect(() => {
    let ignore = false;
    api(`/opportunities/${id}`)
      .then((data) => { if (!ignore) setResult({ id, item: data.opportunity, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ id, item: null, error: err.message }); });
    return () => { ignore = true; };
  }, [id]);

  const backLink = (
    <Link to="/opportunities" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-brand-text">
      <ArrowLeft size={15} aria-hidden="true" /> All opportunities
    </Link>
  );

  // Loading: grey placeholder blocks
  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-8">
        {backLink}
        <div className="mt-4 grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            <div className="h-6 w-1/3 animate-pulse rounded bg-line" />
            <div className="h-10 w-3/4 animate-pulse rounded bg-line" />
            <div className="h-40 animate-pulse rounded-xl bg-line" />
          </div>
          <div className="h-64 animate-pulse rounded-xl bg-line" />
        </div>
      </div>
    );
  }

  // Not found, or the server could not be reached
  if (result.error || !result.item) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <h1 className="text-2xl font-semibold text-ink">We could not find this opportunity</h1>
        <p role="alert" className="mt-2 text-sm text-ink-muted">
          {result.error || "It may have been removed or is no longer published."}
        </p>
        <Link to="/opportunities" className="mt-5 inline-block rounded-full bg-brand px-6 py-2.5 text-sm font-medium text-white hover:bg-brand-hover">
          Browse opportunities
        </Link>
      </div>
    );
  }

  const o = result.item;
  const deadline = deadlineInfo(o.deadline);

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      {backLink}

      <div className="mt-4 grid gap-6 lg:grid-cols-3">

        {/* MAIN COLUMN */}
        <div className="lg:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">{typeLabels[o.type]}</Badge>
            <Badge>{o.country}</Badge>
          </div>

          <h1 className="mt-3 text-3xl font-semibold leading-tight text-ink md:text-4xl">{o.title}</h1>
          {o.organization && <p className="mt-1 text-lg text-ink-muted">{o.organization}</p>}

          <section className="mt-6">
            <h2 className="font-sans text-lg font-semibold text-ink">About</h2>
            {/* whitespace-pre-line keeps the line breaks the admin typed */}
            <p className="mt-2 whitespace-pre-line leading-7 text-ink-muted">{o.description}</p>
          </section>

          {o.eligibility && (
            <section className="mt-6">
              <h2 className="font-sans text-lg font-semibold text-ink">Eligibility requirements</h2>
              <p className="mt-2 whitespace-pre-line leading-7 text-ink-muted">{o.eligibility}</p>
            </section>
          )}
        </div>

        {/* SIDE COLUMN: key facts + the official link. It stays in view while scrolling on large screens. */}
        <aside className="h-fit space-y-4 lg:sticky lg:top-20">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="font-sans text-sm font-semibold uppercase tracking-wide text-ink-muted">Key facts</h2>
            <dl className="mt-2 divide-y divide-line">
              <Fact label="Country">{o.country}</Fact>
              {o.organization && <Fact label="Offered by">{o.organization}</Fact>}
              {o.degreeLevels.length > 0 && (
                <Fact label="Degree levels">{o.degreeLevels.map((d) => degreeLabels[d]).join(", ")}</Fact>
              )}
              {o.fundingType !== "not-applicable" && <Fact label="Funding">{fundingLabels[o.fundingType]}</Fact>}
              <Fact label="Deadline">
                <span className="inline-flex flex-col items-end gap-1">
                  {o.deadline && <span>{formatDate(o.deadline)}</span>}
                  <Badge tone={deadline.tone}>
                    <CalendarClock size={13} aria-hidden="true" /> {deadline.label}
                  </Badge>
                </span>
              </Fact>
              <Fact label="Last updated">{formatDate(o.updatedAt)}</Fact>
            </dl>

            {isClosed(o.deadline) && (
              <p className="mt-3 rounded-lg bg-page px-3 py-2 text-xs text-ink-muted">
                This deadline has passed. Check the official website for the next intake.
              </p>
            )}

            <a
              href={o.officialLink}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex items-center justify-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              Visit official website <ExternalLink size={15} aria-hidden="true" />
            </a>
                        <div className="mt-2">
              <SaveButton opportunityId={o._id} title={o.title} variant="button" />
            </div>
          </div>

          <div className="flex gap-3 rounded-2xl border border-line bg-surface p-4 text-xs leading-5 text-ink-muted">
            <ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
            <p>
              Always confirm requirements, fees and deadlines on the official website before you apply.
              Details can change.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}