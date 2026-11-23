import { useEffect, useState } from "react";

// Friendly messages that rotate while we wait
const messages = [
  "Checking the map...",
  "Finding your next opportunity...",
  "Packing your bags...",
  "Almost there...",
];

// A small globe with a paper plane flying around it.
// fullscreen: centers it in a tall area (for whole-page waits)
// delay: wait this many milliseconds before showing anything, so very fast loads never flash it
export default function BrandLoader({ fullscreen = false, delay = 150, label = "Loading" }) {
  const [visible, setVisible] = useState(delay === 0);
  const [index, setIndex] = useState(0);

  // Show the loader only if loading takes longer than "delay"
  useEffect(() => {
    if (delay === 0) return;
    const timer = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timer); // cleanup: cancel if loading finished first
  }, [delay]);

  // Change the message every 1.8 seconds
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % messages.length), 1800);
    return () => clearInterval(timer);
  }, []);

  if (!visible) return null;

  return (
    // role="status" tells screen readers something is loading
    <div role="status" className={`flex flex-col items-center justify-center gap-3 ${fullscreen ? "min-h-[70vh]" : "py-10"}`}>
      <span className="sr-only">{label}</span>

      {/* The whole sticker also bobs gently */}
      <div className="animate-float-slow">
        <svg viewBox="0 0 120 120" width="112" height="112" aria-hidden="true">
          {/* Dashed flight path: our "route line" motif */}
          <circle cx="60" cy="60" r="50" fill="none" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" className="stroke-lavender" />

          {/* The globe */}
          <circle cx="60" cy="60" r="30" strokeWidth="2" className="fill-brand-soft stroke-brand-text" />
          <ellipse cx="60" cy="60" rx="12" ry="30" fill="none" strokeWidth="1.5" className="stroke-brand-text/60" />
          <path d="M60 30v60 M30 60h60 M33.5 46h53 M33.5 74h53" fill="none" strokeWidth="1.5" strokeLinecap="round" className="stroke-brand-text/60" />

          {/* The plane. The outer group spins around the center of the globe;
              the inner group places the plane at the top and turns it to face the direction it flies. */}
          <g className="animate-orbit" style={{ transformOrigin: "60px 60px" }}>
            <g transform="translate(60 10) rotate(90)">
              <path d="M0 -8 L5.5 7 L0 3.5 L-5.5 7 Z" className="fill-brand" />
            </g>
          </g>
        </svg>
      </div>

      {/* key={index} makes React redraw the text each time, which replays the fade-in.
          aria-hidden: changing text would be read out again and again, so screen readers use the "Loading" label above. */}
      <p key={index} aria-hidden="true" className="animate-fade-in text-sm text-ink-muted">
        {messages[index]}
      </p>
    </div>
  );
}