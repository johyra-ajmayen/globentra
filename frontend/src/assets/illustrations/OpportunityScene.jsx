// A wide, original "postcard" landscape that sits behind the category motif on
// opportunity covers. It gives every card a sense of place without using stock
// photography, and it stays readable in light and dark mode because every colour
// comes from the theme roles. The seed varies the sun and horizon slightly, so a
// grid of cards does not look copy-pasted.
//
// Pure inline SVG, no image files, no external requests.
export default function OpportunityScene({ type = "scholarship", seed = 0, className = "" }) {
  // Deterministic variation from the record id (0-255)
  const sunX = 300 + (seed % 4) * 18;
  const sunY = 46 + (seed % 3) * 8;
  const routeLift = (seed % 5) * 6;

  // A small per-type colour accent keeps the scenes related but not identical.
  const accent = {
    scholarship: "fill-warm/70",
    university: "fill-warm/70",
    destination: "fill-lavender/70",
    fellowship: "fill-brand/50",
    exchange: "fill-lavender/70",
    course: "fill-brand/50",
    event: "fill-warm/70",
  }[type] || "fill-warm/70";

  return (
    <svg
      viewBox="0 0 400 225"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      {/* Soft sun / moon glow */}
      <circle cx={sunX} cy={sunY} r="42" className="fill-warm/20" />
      <circle cx={sunX} cy={sunY} r="24" className="fill-warm/60" />

      {/* Distant hills */}
      <path
        d={`M0 ${158 + routeLift} C 70 120, 130 ${150 + routeLift}, 200 ${140 + routeLift} C 275 130, 330 ${152 + routeLift}, 400 ${124 + routeLift} L400 225 L0 225 Z`}
        className="fill-brand/10"
      />
      <path
        d={`M0 ${192 - routeLift / 2} C 80 166, 150 188, 230 180 C 310 172, 360 190, 400 178 L400 225 L0 225 Z`}
        className="fill-brand/15"
      />

      {/* Horizon silhouette: a few simple buildings, low contrast */}
      <g className="fill-brand/20">
        <rect x="34" y="150" width="14" height="30" rx="1.5" />
        <rect x="52" y="140" width="10" height="40" rx="1.5" />
        <rect x="66" y="156" width="18" height="24" rx="1.5" />
        <rect x="318" y="146" width="12" height="34" rx="1.5" />
        <rect x="334" y="154" width="20" height="26" rx="1.5" />
        <rect x="358" y="138" width="10" height="42" rx="1.5" />
      </g>

      {/* Dotted international route + paper plane */}
      <path
        d={`M-10 ${96 + routeLift} C 90 ${46 + routeLift}, 250 ${100 + routeLift}, 410 ${56 + routeLift}`}
        fill="none"
        strokeWidth="2"
        strokeDasharray="2 9"
        strokeLinecap="round"
        className="stroke-lavender/80"
      />
      <g transform={`translate(378 ${62 + routeLift}) rotate(18)`} className="fill-brand-text/70">
        <path d="M0 -8 L7 8 L0 4 L-7 8 Z" />
      </g>

      {/* Tiny floating particles */}
      <circle cx="84" cy="62" r="2" className="fill-brand-text/30" />
      <circle cx="196" cy="44" r="1.6" className="fill-lavender/60" />
      <circle cx="262" cy="86" r="2.2" className={accent} />
    </svg>
  );
}
