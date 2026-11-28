// Simple, original architectural silhouettes used behind each destination tile.
// They are decorative (aria-hidden) and drawn in currentColor so they inherit the
// brand text colour and never overpower the country name. Unknown countries get
// a neutral skyline so the layout never breaks.
function Shape({ country }) {
  switch (country) {
    case "united kingdom":
    case "uk":
    case "england":
      return (
        <g>
          <rect x="70" y="40" width="26" height="66" />
          <rect x="66" y="52" width="34" height="8" />
          <circle cx="83" cy="34" r="10" />
          <path d="M83 18 L83 24" strokeWidth="3" />
          <rect x="104" y="70" width="30" height="36" />
          <rect x="40" y="78" width="24" height="28" />
        </g>
      );
    case "germany":
      return (
        <g>
          <rect x="52" y="60" width="96" height="46" />
          <rect x="60" y="44" width="80" height="18" />
          <rect x="66" y="66" width="10" height="40" />
          <rect x="88" y="66" width="10" height="40" />
          <rect x="110" y="66" width="10" height="40" />
          <rect x="132" y="66" width="10" height="40" />
        </g>
      );
    case "canada":
      return (
        <g>
          <path d="M20 106 L60 46 L92 96 L120 40 L180 106 Z" />
          <path d="M150 40 l6 10 l12 2 l-9 8 l3 12 l-12 -6 l-12 6 l3 -12 l-9 -8 l12 -2 Z" strokeWidth="2" />
        </g>
      );
    case "japan":
      return (
        <g>
          <path d="M30 106 L90 34 L150 106 Z" />
          <path d="M78 34 L90 24 L102 34 Z" />
          <rect x="150" y="70" width="8" height="36" />
          <rect x="140" y="62" width="28" height="8" />
          <rect x="144" y="50" width="20" height="8" />
        </g>
      );
    case "australia":
      return (
        <g>
          <path d="M40 106 C 60 60, 80 60, 92 100 C 100 70, 118 70, 128 106 Z" />
          <path d="M132 106 C 150 66, 168 66, 176 106 Z" />
        </g>
      );
    case "france":
      return (
        <g>
          <path d="M100 24 L108 106 H92 Z" />
          <path d="M84 70 H116 M88 54 H112 M80 88 H120" strokeWidth="3" />
        </g>
      );
    case "italy":
      return (
        <g>
          <rect x="40" y="60" width="120" height="46" />
          <path d="M56 106 V78 a10 10 0 0 1 20 0 v28 M92 106 V78 a10 10 0 0 1 20 0 v28 M128 106 V78 a10 10 0 0 1 20 0 v28" strokeWidth="3" />
        </g>
      );
    case "united states":
    case "usa":
    case "united states of america":
      return (
        <g>
          <rect x="40" y="70" width="26" height="36" />
          <rect x="72" y="50" width="24" height="56" />
          <rect x="102" y="62" width="22" height="44" />
          <rect x="130" y="44" width="26" height="62" />
          <path d="M143 44 V30" strokeWidth="3" />
        </g>
      );
    default:
      return (
        <g>
          <rect x="36" y="74" width="28" height="32" />
          <rect x="70" y="58" width="26" height="48" />
          <rect x="102" y="68" width="24" height="38" />
          <rect x="132" y="50" width="28" height="56" />
        </g>
      );
  }
}

export default function Landmark({ country, className = "" }) {
  const key = (country || "").trim().toLowerCase();
  return (
    <svg viewBox="0 0 200 120" aria-hidden="true" className={className} fill="currentColor">
      <g opacity="0.18">
        <Shape country={key} />
      </g>
      <rect x="0" y="104" width="200" height="3" opacity="0.25" />
    </svg>
  );
}