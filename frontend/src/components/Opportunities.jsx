import { Link } from "react-router";
import { GraduationCap, Landmark, Globe, ArrowRight } from "lucide-react";

// Same idea as TrustIntro: one list, one card design.
// "to" is the page each card opens (these pages come later).
const categories = [
  {
    icon: GraduationCap,
    title: "Scholarships",
    text: "Explore funding opportunities, eligibility criteria, application requirements and important deadlines.",
    to: "/opportunities?type=scholarship",
    cta: "Discover scholarships",
  },
  {
    icon: Landmark,
    title: "Universities",
    text: "Discover universities, degree programs, admission requirements and official university websites.",
    to: "/opportunities?type=university",
    cta: "Explore universities",
  },
  {
    icon: Globe,
    title: "Study Destinations",
    text: "Learn about different countries, study options, education systems and available opportunities.",
    to: "/opportunities?type=destination",
    cta: "Explore destinations",
  },
];

const Opportunities = () => {
  return (
    // Opportunities section (id lets the navbar link scroll here)
    <section id="opportunities" className="bg-page py-12 md:py-16">
      <div className="mx-auto max-w-7xl px-6">

        {/* Section heading */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">
              Explore your possibilities
            </p>

            <h2 className="mt-3 text-3xl font-semibold text-ink md:text-4xl">
              Find your next opportunity.
            </h2>

            <p className="mt-3 max-w-xl leading-7 text-ink-muted">
              Discover different pathways to international education. Start exploring
              and find the opportunities that match your goals.
            </p>
          </div>

          {/* View all link */}
          <Link to="/opportunities" className="inline-flex items-center gap-1.5 font-semibold text-brand-text hover:underline">
            Explore all opportunities <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        {/* Opportunity cards */}
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {categories.map(({ icon: Icon, title, text, to, cta }, index) => (
            <div
              key={title}
              className="rounded-2xl border border-line bg-surface p-6 transition hover:border-brand-text/50 hover:shadow-lg"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                  <Icon size={24} aria-hidden="true" />
                </div>

                {/* index starts at 0, so we add 1 to show 01, 02, 03 */}
                <span className="text-sm text-ink-muted">{String(index + 1).padStart(2, "0")}</span>
              </div>

              <h3 className="mt-5 text-xl font-semibold text-ink">{title}</h3>
              <p className="mt-2 leading-7 text-ink-muted">{text}</p>

              <Link to={to} className="mt-5 inline-flex items-center gap-1.5 font-semibold text-brand-text hover:underline">
                {cta} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};

export default Opportunities;