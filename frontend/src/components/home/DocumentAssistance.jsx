import { Link } from "react-router";
import { FileText, ArrowRight } from "lucide-react";
import Reveal from "../Reveal";
import { useLanguage } from "../../context/LanguageContext";
import DocumentWorkspace from "../../assets/illustrations/DocumentWorkspace";

// Templates to download, and the Document Studio (checks, corrections, new documents by our team).
// The visual is a fictional workspace mockup.
export default function DocumentAssistance() {
  const { t } = useLanguage();
  return (
    <section id="documents" className="bg-page py-12 md:py-16">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-6 lg:grid-cols-2 lg:gap-14">

        {/* Left: message */}
        <Reveal>
          <div className="flex items-center gap-3">
            <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("docs.eyebrow")}</p>
          </div>
          <h2 className="mt-3 text-balance text-3xl font-semibold text-ink md:text-4xl">
            {t("docs.heading")}
          </h2>
          <p className="mt-3 max-w-lg leading-7 text-ink-muted">
            {t("docs.intro")}
          </p>

          <ul className="mt-5 space-y-2.5 text-sm text-ink">
            {["docs.b1", "docs.b2", "docs.b3"].map((line) => (
              <li key={line} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                  <FileText size={15} aria-hidden="true" />
                </span>
                {t(line)}
              </li>
            ))}
          </ul>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link to="/document-templates" className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-hover">
              {t("docs.templates")} <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link to="/opportunities" className="rounded-full border border-brand-text px-6 py-3 font-medium text-brand-text transition hover:bg-brand-soft">
              {t("common.browse")}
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