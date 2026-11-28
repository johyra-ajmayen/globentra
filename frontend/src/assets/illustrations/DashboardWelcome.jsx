// Decorative illustration for the admin welcome header. It suggests the real
// things the dashboard shows: content cards, a small bar chart and a globe.
// Drawn in white/lavender/warm so it reads on the brand-coloured header.
export default function DashboardWelcome({ className = "" }) {
  return (
    <svg viewBox="0 0 360 200" aria-hidden="true" className={className}>
      {/* Soft backdrop panels */}
      <rect x="18" y="24" width="324" height="156" rx="18" className="fill-white/10" />
      <rect x="30" y="36" width="300" height="132" rx="14" className="fill-white/10" />

      {/* Small stat cards */}
      <g>
        <rect x="46" y="52" width="78" height="34" rx="8" className="fill-white/20" />
        <rect x="56" y="60" width="26" height="5" rx="2.5" className="fill-warm" />
        <rect x="56" y="70" width="44" height="8" rx="4" className="fill-white/80" />

        <rect x="132" y="52" width="78" height="34" rx="8" className="fill-white/20" />
        <rect x="142" y="60" width="30" height="5" rx="2.5" className="fill-lavender" />
        <rect x="142" y="70" width="38" height="8" rx="4" className="fill-white/80" />
      </g>

      {/* Bar chart */}
      <g>
        <rect x="46" y="100" width="164" height="54" rx="8" className="fill-white/15" />
        <rect x="58" y="132" width="12" height="14" rx="3" className="fill-warm/80" />
        <rect x="78" y="122" width="12" height="24" rx="3" className="fill-lavender/80" />
        <rect x="98" y="112" width="12" height="34" rx="3" className="fill-white/70" />
        <rect x="118" y="126" width="12" height="20" rx="3" className="fill-warm/80" />
        <rect x="138" y="116" width="12" height="30" rx="3" className="fill-lavender/80" />
        <rect x="158" y="108" width="12" height="38" rx="3" className="fill-white/70" />
        <rect x="178" y="120" width="12" height="26" rx="3" className="fill-warm/80" />
      </g>

      {/* Globe + routes */}
      <g>
        <circle cx="270" cy="108" r="42" className="fill-white/15 stroke-white/50" strokeWidth="1.5" />
        <g fill="none" strokeWidth="1.2" className="stroke-white/40">
          <ellipse cx="270" cy="108" rx="16" ry="42" />
          <ellipse cx="270" cy="108" rx="31" ry="42" />
          <path d="M228 108 H312 M270 66 V150 M238 86 H302 M238 130 H302" />
        </g>
        <path d="M232 150 C 258 128, 300 150, 324 96" fill="none" strokeWidth="1.8" strokeDasharray="2 7" strokeLinecap="round" className="stroke-warm" />
        <circle cx="300" cy="84" r="5" className="fill-warm" />
        <circle cx="300" cy="84" r="9" fill="none" strokeWidth="1.5" className="stroke-warm/60" />
      </g>

      {/* Verification badge */}
      <g transform="translate(46 166)">
        <circle cx="10" cy="10" r="10" className="fill-warm" />
        <path d="M5 10 l3.5 3.5 L15 7" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="stroke-[#282333]" />
        <rect x="26" y="6" width="74" height="8" rx="4" className="fill-white/40" />
      </g>

      {/* Sparkles */}
      <path d="M330 44 l2.5 6 l6 2.5 l-6 2.5 l-2.5 6 l-2.5 -6 l-6 -2.5 l6 -2.5 Z" className="fill-warm/80" />
    </svg>
  );
}
