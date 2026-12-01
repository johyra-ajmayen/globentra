import { Link } from "react-router";
import { ArrowRight, Sparkles } from "lucide-react";
import TemplateLibrary from "../components/TemplateLibrary";

// Public page: anyone can browse and download templates.
// Logged-in users can also ask the team for a review in the Document Studio.
export default function DocumentsPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">Document templates</p>
          <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">
            Start with a structure that already works.
          </h1>
          <p className="mt-3 leading-7 text-ink-muted">
            Download updated templates for CVs, Statements of Purpose, Letters of Recommendation, and
            research proposals tailored by goal—scholarships, PhD programmes, or international jobs.
          </p>
        </div>

        {/* Bridge to the Document Studio (login is asked for there, then the user comes back) */}
        <Link
          to="/document-studio"
          className="group flex max-w-sm items-start gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-brand-text"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
            <Sparkles size={17} aria-hidden="true" />
          </span>
          <span>
            <span className="flex items-center gap-1 text-sm font-semibold text-ink">
              Need expert help? Open Document Studio
              <ArrowRight size={15} className="transition group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
            <span className="mt-0.5 block text-xs leading-5 text-ink-muted">
              Get your draft checked, corrected, or written from your brief.
            </span>
          </span>
        </Link>
      </div>

      <TemplateLibrary />
    </div>
  );
}
