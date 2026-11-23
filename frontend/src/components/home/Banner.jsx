import { Link } from "react-router";
import { ArrowRight, CalendarClock, FileText, Bookmark, ShieldCheck } from "lucide-react";
import Reveal from "../Reveal";
import Photo from "../Photo";

// Three short facts, all of which are TRUE of the product today
const points = [
  { icon: ShieldCheck, text: "Official links on every listing" },
  { icon: CalendarClock, text: "Deadlines at a glance" },
  { icon: Bookmark, text: "Save and compare" },
];

// A small floating card. It is decoration, so screen readers skip it (aria-hidden).
function FloatCard({ icon: Icon, title, detail, className, iconClass = "bg-brand-soft text-brand-text", delay = "0s" }) {
  return (
    <div
      aria-hidden="true"
      style={{ animationDelay: delay }}
      className={`absolute z-10 items-center gap-3 rounded-xl border border-line bg-surface p-3 shadow-lg ${className}`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${iconClass}`}>
        <Icon size={18} />
      </span>
      <span className="pr-1">
        <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{title}</span>
        <span className="block whitespace-nowrap text-sm font-semibold text-ink">{detail}</span>
      </span>
    </div>
  );
}

const Banner = () => {
  return (
    // overflow-x-clip stops decorations from ever creating a sideways scrollbar
    <section className="relative overflow-x-clip bg-page">

      {/* One soft glow in the brand lavender, behind the photos. Decorative only. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-lavender/20 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-6 py-10 md:py-14">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-12">

          {/* LEFT SIDE: the message */}
          <div>
            <Reveal>
              <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-brand-text">
                Your journey starts here
              </p>
            </Reveal>

            <Reveal delay={80}>
              <h1 className="text-balance text-4xl font-semibold leading-tight text-ink md:text-5xl">
                Your dreams deserve a <span className="text-brand-text">global</span> destination.
              </h1>
            </Reveal>

            <Reveal delay={160}>
              <p className="mt-5 max-w-lg text-base leading-7 text-ink-muted md:text-lg">
                Discover international scholarships, explore universities and prepare your
                application documents with guidance designed around your future.
              </p>
            </Reveal>

            <Reveal delay={240}>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  to="/opportunities"
                  className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-hover"
                >
                  Explore opportunities <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <a
                  href="#ai-assistant"
                  className="rounded-full border border-brand-text px-6 py-3 font-medium text-brand-text transition hover:bg-brand-soft"
                >
                  Meet your AI guide
                </a>
              </div>
            </Reveal>

            <Reveal delay={320}>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
                {points.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-2">
                    <Icon size={16} className="text-brand-text" aria-hidden="true" /> {text}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          {/* RIGHT SIDE: photo mosaic with floating cards */}
          <Reveal delay={200} className="relative isolate w-full">

            {/* Dashed frame behind the photos: the "route line" idea, our signature detail */}
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 translate-x-3 translate-y-3 rounded-2xl border-2 border-dashed border-lavender/60"
            />

            {/* The mosaic: one tall photo on the left, two squares stacked on the right */}
            <div className="grid aspect-5/4 grid-cols-5 grid-rows-2 gap-3">
              <Photo
                src="/images/hero-students.webp"
                alt="Students studying together on a university campus"
                width={1200}
                height={1500}
                priority
                className="col-span-3 row-span-2 rounded-2xl"
              />
              <Photo
                src="/images/hero-campus.webp"
                alt="A university campus building"
                width={800}
                height={800}
                className="col-span-2 rounded-2xl"
              />
              <Photo
                src="/images/hero-documents.webp"
                alt="Hands writing an application at a desk"
                width={800}
                height={800}
                className="col-span-2 rounded-2xl"
              />
            </div>

            {/* Floating cards. The different delays keep them from bobbing in sync. */}
            <FloatCard
              icon={CalendarClock}
              title="Deadline reminder"
              detail="Closes in 12 days"
              iconClass="bg-warm text-[#282333]"
              className="left-3 top-4 flex animate-float md:-left-6 md:top-8"
            />
            <FloatCard
              icon={Bookmark}
              title="Shortlist"
              detail="Saved for later"
              delay="1.5s"
              className="right-3 top-[42%] hidden animate-float-slow sm:flex md:-right-5"
            />
            <FloatCard
              icon={FileText}
              title="Document draft"
              detail="Statement of Purpose"
              delay="3s"
              className="bottom-4 left-3 flex animate-float md:-left-6 md:bottom-8"
            />

            <p className="mt-4 text-center text-[11px] text-ink-muted md:text-right">
              Preview cards are illustrative.
            </p>
          </Reveal>

        </div>
      </div>
    </section>
  );
};

export default Banner;