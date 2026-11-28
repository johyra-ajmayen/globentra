import { Link } from "react-router";
import { FileText, ArrowRight } from "lucide-react";
import Reveal from "../Reveal";
import Badge from "../Badge";
import DocumentWorkspace from "../../assets/illustrations/DocumentWorkspace";

// Honest preview: the document studio is marked "Launching soon" and does not
// pretend to be live. The visual is a fictional workspace mockup.
export default function DocumentAssistance() {
  return (
    <section id="documents" className="bg-page py-12 md:py-16">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 lg:grid-cols-2 lg:gap-14">

        {/* Left: message */}
        <Reveal>
          <div className="flex items-center gap-3">
            <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">Document assistance</p>
            <Badge tone="warm">Early access</Badge>
          </div>
          <h2 className="mt-3 text-balance text-3xl font-semibold text-ink md:text-4xl">
            Every document, one calm workspace.
          </h2>
          <p className="mt-3 max-w-lg leading-7 text-ink-muted">
            Download free templates for the paperwork that stands between you and your offer,
            then adapt them to your story. The full guided studio with drafts and versions is
            coming soon.
          </p>

          <ul className="mt-5 space-y-2.5 text-sm text-ink">
            {[
              "Ready-made structures for statements, CVs and more",
              "Download in PDF or Word and make them yours",
              "More templates added by the GLOBENTRA team",
            ].map((line) => (
              <li key={line} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                  <FileText size={15} aria-hidden="true" />
                </span>
                {line}
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link to="/document-templates" className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-hover">
              Browse document templates <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link to="/opportunities" className="rounded-full border border-brand-text px-6 py-3 font-medium text-brand-text transition hover:bg-brand-soft">
              Browse opportunities
            </Link>
          </div>
        </Reveal>

        {/* Right: the workspace illustration */}
        <Reveal delay={150} className="relative isolate">
          <div aria-hidden="true" className="absolute inset-0 -z-10 translate-x-3 translate-y-3 rounded-2xl bg-brand-soft" />
          <DocumentWorkspace className="h-auto w-full drop-shadow-sm" />
        </Reveal>
      </div>
    </section>
  );
}