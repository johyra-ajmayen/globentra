import { useRef } from "react";

// Wrap anything in <TiltCard> and it tilts slightly towards the mouse, like a physical card.
// Only for real mouse pointers (not touch), and never for people who asked for reduced motion.
export default function TiltCard({ children, className = "", max = 5 }) {
  const ref = useRef(null);

  const handleMove = (event) => {
    if (event.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const element = ref.current;
    if (!element) return;

    // Where is the mouse inside the card? From -0.5 (left/top edge) to +0.5 (right/bottom edge)
    const box = element.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;

    // perspective gives the 3D depth. rotateX tilts up/down, rotateY tilts left/right.
    element.style.transform =
      `perspective(900px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg)`;
  };

  // Mouse leaves: remove the tilt (the CSS transition below eases it back)
  const handleLeave = () => {
    if (ref.current) ref.current.style.transform = "";
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`transition-transform duration-200 ease-out will-change-transform ${className}`}
    >
      {children}
    </div>
  );
}