import { Search, FileText, ListChecks, MessageCircle } from "lucide-react";
import Reveal from "../Reveal";
import Badge from "../Badge";
import StepArt from "../../assets/illustrations/StepArt";
import { useHomepage } from "../../context/HomepageContext";

// Every step describes the GLOBENTRA journey (Explore → Guidance → Prepare → Track)
const steps = [
  { icon: Search, title: "Explore", text: "Browse scholarships, universities and destinations. Filter by country, degree level and funding." },
  { icon: MessageCircle, title: "Guidance", text: "Get clear, plain-language answers that always point you back to the official source." },
  { icon: FileText, title: "Prepare", text: "Organise your documents and drafts so each deadline feels manageable." },
  { icon: ListChecks, title: "Track", text: "Keep your saved opportunities in one shortlist so nothing gets lost along the way." },
];

// Features still being built. We say so openly.
const comingNext = [
  { icon: FileText, label: "Document Studio" },
  { icon: ListChecks, label: "Application Tracker" },
  { icon: MessageCircle, label: "AI Guide" },
];

const HowItWorks = () => {
  // Published CMS copy, with the original heading as the fallback.
  const { content } = useHomepage();
  const heading = content?.howItWorksHeading || "From curious to applying, in four steps.";
  const subtitle = content?.howItWorksSubtitle || "";

  return (
    // id lets the navbar link "How It Works" scroll here
    <section id="how-it-works" className="border-y border-line bg-surface py-12 md:py-16">
      <div className="mx-auto max-w-5xl px-6">

        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">How it works</p>
          <h2 className="mt-3 text-3xl font-semibold text-ink md:text-4xl">{heading}</h2>
          {subtitle && <p className="mt-3 leading-7 text-ink-muted">{subtitle}</p>}
        </Reveal>

        {/* The steps, joined by the dotted route line */}
        <ol className="relative mt-10 grid gap-8 md:grid-cols-4 md:gap-6">

          {/* Route line: vertical on phones, horizontal from tablets up. Decorative. */}
          <span aria-hidden="true" className="absolute bottom-5 left-5 top-5 border-l-2 border-dashed border-lavender/60 md:hidden" />
          <span aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-5 hidden border-t-2 border-dashed border-lavender/60 md:block" />

          {steps.map(({ title, text }, index) => (
            <Reveal as="li" key={title} delay={index * 120} className="relative flex gap-4 md:flex-col md:items-center md:text-center">
              {/* The tile sits on top of the line (z-10) and hides the part behind it */}
              <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-line bg-surface text-brand-text shadow-sm">
                <StepArt index={index} className="h-7 w-7" />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Step {index + 1}</p>
                <h3 className="font-sans text-lg font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-ink-muted">{text}</p>
              </div>
            </Reveal>
          ))}
        </ol>

        {/* Coming next */}
        <Reveal className="mt-10 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-page px-4 py-4">
          <Badge tone="warm">Coming next</Badge>
          {comingNext.map(({ icon: Icon, label }) => (
            <span key={label} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-muted">
              <Icon size={13} aria-hidden="true" /> {label}
            </span>
          ))}
        </Reveal>

      </div>
    </section>
  );
};

export default HowItWorks;