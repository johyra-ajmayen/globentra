import { useId } from "react";

// The GLOBENTRA AI Assistant's avatar (original artwork): a small, friendly robot with a glowing
// antenna, big eyes, rosy cheeks and a smile, on the brand gradient. Decorative: the name is
// always written next to it.
// animated: the chat head's robot waves every few seconds, blinks and its antenna glows
// (index.css, "bot-*"; switched off when the device asks for reduced motion).
export default function AssistantAvatar({ className = "h-9 w-9", animated = false }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" className={`shrink-0 ${animated ? "bot-animated" : ""} ${className}`}>
      <defs>
        <linearGradient id={`ga-bg-${id}`} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8B68D0" />
          <stop offset="1" stopColor="#5B3E96" />
        </linearGradient>
        <clipPath id={`ga-round-${id}`}><circle cx="24" cy="24" r="24" /></clipPath>
      </defs>
      <circle cx="24" cy="24" r="24" fill={`url(#ga-bg-${id})`} />

      <g clipPath={`url(#ga-round-${id})`}>
        {/* body peeking out at the bottom, with a little heart light */}
        <rect x="14.5" y="35.5" width="19" height="14" rx="6" fill="#E4D9F7" />
        <path d="M24 42.6 C 22.2 41.2, 21.2 40.3, 21.2 39.2 A 1.4 1.4 0 0 1 24 38.9 A 1.4 1.4 0 0 1 26.8 39.2 C 26.8 40.3, 25.8 41.2, 24 42.6 Z" fill="#E58FB4" />
      </g>

      {/* a little arm raised to wave (it moves on the chat head) */}
      <g className="bot-wave">
        <path d="M33 38.5 L 40.6 30" stroke="#C9B5EE" strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="41.2" cy="29.2" r="2.7" fill="#F3EEFB" stroke="#FFFFFF" strokeWidth="1" />
      </g>

      {/* antenna with a glowing tip */}
      <path d="M24 13.5 V 9" stroke="#F3EEFB" strokeWidth="1.8" strokeLinecap="round" />
      <circle className="bot-glow" cx="24" cy="7.4" r="2.6" fill="#F6D9A8" />
      <circle cx="23.2" cy="6.6" r="0.8" fill="#FFFFFF" />

      {/* ears */}
      <rect x="7.6" y="20" width="4.4" height="9" rx="2.2" fill="#C9B5EE" />
      <rect x="36" y="20" width="4.4" height="9" rx="2.2" fill="#C9B5EE" />

      {/* head */}
      <rect x="10.5" y="13" width="27" height="22.5" rx="9.5" fill="#F3EEFB" stroke="#FFFFFF" strokeWidth="1.4" />
      {/* face screen */}
      <rect x="14" y="17" width="20" height="14.5" rx="6.5" fill="#2F2350" />

      {/* big eyes with sparkles */}
      <g className="bot-blink">
        <ellipse cx="19.6" cy="23.2" rx="2.5" ry="3" fill="#BFF3FF" />
        <ellipse cx="28.4" cy="23.2" rx="2.5" ry="3" fill="#BFF3FF" />
        <circle cx="20.4" cy="22.1" r="0.9" fill="#FFFFFF" />
        <circle cx="29.2" cy="22.1" r="0.9" fill="#FFFFFF" />
      </g>

      {/* rosy cheeks and a smile */}
      <ellipse cx="16.6" cy="27.6" rx="1.5" ry="1" fill="#F29BC0" opacity="0.85" />
      <ellipse cx="31.4" cy="27.6" rx="1.5" ry="1" fill="#F29BC0" opacity="0.85" />
      <path d="M21.6 27.4 Q 24 29.6, 26.4 27.4" fill="none" stroke="#BFF3FF" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
