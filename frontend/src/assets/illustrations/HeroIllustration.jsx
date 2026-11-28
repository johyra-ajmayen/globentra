// The signature GLOBENTRA hero illustration: a stylized globe linked by dotted
// international routes to illustrated students and floating academic motifs.
// Pure inline SVG (no image files), themed with CSS roles so it works in light
// and dark mode. Motion uses the shared .animate-float / .animate-dash classes,
// which are disabled automatically for prefers-reduced-motion users.
export default function HeroIllustration({ className = "" }) {
  return (
    <svg
      viewBox="0 0 520 420"
      role="img"
      aria-label="Illustration of a globe connecting students to international opportunities"
      className={className}
    >
      <defs>
        <linearGradient id="heroPanel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className="text-brand-soft" stopColor="currentColor" />
          <stop offset="1" className="text-surface" stopColor="currentColor" />
        </linearGradient>
      </defs>

      {/* Rounded backdrop panel */}
      <rect x="8" y="8" width="504" height="404" rx="28" className="fill-brand-soft/60" />
      <rect x="8" y="8" width="504" height="404" rx="28" fill="none" strokeWidth="2" strokeDasharray="2 10" className="stroke-lavender/60" />

      {/* Dotted international routes (marching dots) */}
      <g fill="none" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="2 12" className="stroke-brand-text/50 animate-dash">
        <path d="M120 320 C 220 250, 300 180, 470 120" />
        <path d="M120 320 C 240 330, 360 300, 470 250" />
      </g>

      {/* Globe (left) */}
      <g>
        <circle cx="150" cy="210" r="82" className="fill-surface stroke-brand-text/70" strokeWidth="3" />
        <ellipse cx="150" cy="210" rx="34" ry="82" fill="none" strokeWidth="2" className="stroke-brand-text/50" />
        <path d="M68 210 H232 M150 128 V292 M92 165 H208 M92 255 H208" strokeWidth="2" className="stroke-brand-text/50" />
        {/* Bangladesh pin on the globe */}
        <circle cx="150" cy="238" r="7" className="fill-brand" />
        <circle cx="150" cy="238" r="13" fill="none" strokeWidth="2" className="stroke-brand/60 animate-ping" />
      </g>

      {/* Illustrated students (center-right) with laptop + book */}
      <g>
        {/* student one */}
        <circle cx="300" cy="250" r="26" className="fill-warm" />
        <rect x="262" y="278" width="76" height="86" rx="26" className="fill-brand/85" />
        {/* student two */}
        <circle cx="392" cy="266" r="22" className="fill-warm" />
        <rect x="360" y="290" width="64" height="74" rx="22" className="fill-lavender/80" />
        {/* laptop */}
        <rect x="286" y="322" width="70" height="44" rx="6" className="fill-surface stroke-brand-text/60" strokeWidth="2" />
        <rect x="278" y="366" width="86" height="8" rx="4" className="fill-brand-text/70" />
        {/* book stack */}
        <rect x="372" y="350" width="54" height="12" rx="3" className="fill-brand" />
        <rect x="378" y="338" width="48" height="12" rx="3" className="fill-lavender" />
      </g>

      {/* Floating academic motifs */}
      <g className="animate-float">
        {/* graduation cap */}
        <g transform="translate(430 70)">
          <path d="M0 0 L34 14 L0 28 L-34 14 Z" className="fill-brand" />
          <path d="M34 14 L34 34" strokeWidth="3" className="stroke-brand" />
          <circle cx="34" cy="38" r="4" className="fill-brand" />
        </g>
      </g>
      <g className="animate-float-slow">
        {/* scholarship card */}
        <g transform="translate(60 70) rotate(-8)">
          <rect width="86" height="58" rx="10" className="fill-surface stroke-brand-text/50" strokeWidth="2" />
          <rect x="12" y="14" width="34" height="8" rx="4" className="fill-brand/80" />
          <rect x="12" y="30" width="62" height="6" rx="3" className="fill-lavender/80" />
          <circle cx="66" cy="40" r="10" className="fill-warm" />
        </g>
      </g>
      <g className="animate-float">
        {/* location pin */}
        <g transform="translate(470 210)">
          <path d="M0 0 C -14 0 -22 10 -22 22 C -22 38 0 54 0 54 C 0 54 22 38 22 22 C 22 10 14 0 0 0 Z" className="fill-brand" />
          <circle cx="0" cy="22" r="8" className="fill-surface" />
        </g>
      </g>

      {/* Paper plane */}
      <g className="animate-float-slow" transform="translate(250 120) rotate(90)">
        <path d="M0 -16 L12 14 L0 7 L-12 14 Z" className="fill-brand-text/80" />
      </g>
    </svg>
  );
}