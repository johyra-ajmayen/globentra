// A decorative globe with dotted routes and destination pins, used in page
// headers where a little visual context helps. Pure inline SVG in the brand
// palette; hidden from screen readers because it carries no information.
export default function GlobeRoutes({ className = "" }) {
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true" className={className}>
      {/* Orbit rings */}
      <ellipse cx="150" cy="112" rx="118" ry="46" fill="none" strokeWidth="1.5" strokeDasharray="2 8" className="stroke-lavender/70" transform="rotate(-12 150 112)" />
      <ellipse cx="150" cy="112" rx="94" ry="34" fill="none" strokeWidth="1.5" strokeDasharray="2 8" className="stroke-brand-text/40" transform="rotate(16 150 112)" />

      {/* Globe */}
      <circle cx="150" cy="112" r="62" className="fill-brand-soft stroke-brand-text/40" strokeWidth="2" />
      <g fill="none" strokeWidth="1.5" className="stroke-brand-text/45">
        <ellipse cx="150" cy="112" rx="24" ry="62" />
        <ellipse cx="150" cy="112" rx="46" ry="62" />
        <path d="M88 112 H212 M150 50 V174 M103 76 H197 M103 148 H197" />
      </g>

      {/* Highlight */}
      <path d="M112 78 a48 48 0 0 1 64 -10" fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-surface/70" />

      {/* Destination pins */}
      <g>
        <path d="M232 48 C 224 48 219 55 219 62 C 219 72 232 84 232 84 C 232 84 245 72 245 62 C 245 55 240 48 232 48 Z" className="fill-brand" />
        <circle cx="232" cy="62" r="4.5" className="fill-surface" />
        <path d="M62 146 C 54 146 49 153 49 160 C 49 170 62 182 62 182 C 62 182 75 170 75 160 C 75 153 70 146 62 146 Z" className="fill-lavender" />
        <circle cx="62" cy="160" r="4.5" className="fill-surface" />
      </g>

      {/* Small floating cards */}
      <g transform="translate(24 42) rotate(-8)">
        <rect width="56" height="36" rx="8" className="fill-surface stroke-brand-text/30" strokeWidth="1.5" />
        <rect x="9" y="9" width="22" height="5" rx="2.5" className="fill-brand/70" />
        <rect x="9" y="19" width="38" height="4" rx="2" className="fill-lavender/70" />
      </g>
      <g transform="translate(244 140) rotate(7)">
        <rect width="52" height="34" rx="8" className="fill-surface stroke-brand-text/30" strokeWidth="1.5" />
        <circle cx="14" cy="17" r="7" className="fill-warm" />
        <rect x="26" y="11" width="18" height="4" rx="2" className="fill-brand/60" />
        <rect x="26" y="20" width="14" height="3" rx="1.5" className="fill-lavender/60" />
      </g>

      {/* Sparkles */}
      <path d="M282 92 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z" className="fill-warm" />
      <circle cx="42" cy="118" r="3" className="fill-brand-text/40" />
    </svg>
  );
}
