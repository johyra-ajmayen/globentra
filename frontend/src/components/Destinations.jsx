import { Link } from "react-router";
import { ArrowRight, MapPin } from "lucide-react";
import Photo from "./Photo";
import Reveal from "./Reveal";

// EDIT THIS LIST to match your data.
// "name" must match the country text typed in the admin form EXACTLY (spelling and capitals),
// because the Explorer filters by that exact text.
// "image" is the file you saved in public/images/.
const destinations = [
  { name: "United Kingdom", image: "/images/dest-uk.webp" },
  { name: "Germany", image: "/images/dest-germany.webp" },
  { name: "Canada", image: "/images/dest-canada.webp" },
];

const Destinations = () => {
  return (
    <section className="border-y border-line bg-surface py-12 md:py-16">
      <div className="mx-auto max-w-7xl px-6">

        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">Study destinations</p>
          <h2 className="mt-3 text-3xl font-semibold text-ink md:text-4xl">Where will you go?</h2>
          <p className="mt-3 leading-7 text-ink-muted">
            Choose a country to see the scholarships and universities published for it.
          </p>
        </Reveal>

        <div className="mt-8 grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {destinations.map((d, index) => (
            // index * 100 makes the tiles appear one after another
            <Reveal key={d.name} delay={index * 100}>
              <Link
                to={`/opportunities?country=${encodeURIComponent(d.name)}`}
                className="group relative block aspect-[4/5] overflow-hidden rounded-2xl"
              >
                {/* alt="" because the text on the tile already names the country */}
                <Photo
                  src={d.image}
                  alt=""
                  width={800}
                  height={1000}
                  className="absolute inset-0"
                  imgClassName="transition duration-500 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  placeholderClass="bg-brand"
                  iconClass="text-white/25"
                />

                {/* A dark fade at the bottom keeps the white text readable on ANY photo */}
                <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent" />

                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-white/80">
                    <MapPin size={12} aria-hidden="true" /> Study destination
                  </p>
                  <h3 className="mt-1 font-display text-xl font-semibold sm:text-2xl">{d.name}</h3>
                  <span className="mt-1 inline-flex items-center gap-1 text-sm font-medium">
                    Explore opportunities
                    <ArrowRight size={14} aria-hidden="true" className="transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}

          {/* The last tile: all countries */}
          <Reveal delay={destinations.length * 100}>
            <Link
              to="/opportunities"
              className="group flex aspect-[4/5] flex-col justify-between rounded-2xl bg-brand p-5 text-white transition hover:bg-brand-hover"
            >
              <MapPin size={28} aria-hidden="true" className="text-warm" />
              <div>
                <h3 className="font-display text-xl font-semibold sm:text-2xl">See every country</h3>
                <p className="mt-1 text-sm text-white/80">Browse all published opportunities.</p>
                <span className="mt-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition group-hover:translate-x-1">
                  <ArrowRight size={16} aria-hidden="true" />
                </span>
              </div>
            </Link>
          </Reveal>
        </div>

      </div>
    </section>
  );
};

export default Destinations;