import { useEffect, useRef, useState } from "react";

// Wrap anything in <Reveal> and it fades up the first time it scrolls into view.
// delay (in milliseconds) lets neighbouring items appear one after another.
export default function Reveal({ children, delay = 0, className = "", as: Tag = "div" }) {
  const ref = useRef(null); // points to the real HTML element

  // Very old browsers without IntersectionObserver simply show the content straight away
  const [visible, setVisible] = useState(
    () => typeof window === "undefined" || !("IntersectionObserver" in window)
  );

  useEffect(() => {
    const element = ref.current;
    if (!element || !("IntersectionObserver" in window)) return;

    // IntersectionObserver tells us when an element enters the visible part of the screen
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect(); // we only animate once
        }
      },
      { threshold: 0.15 } // when 15% of it is visible
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      style={{ "--reveal-delay": `${delay}ms` }}
      className={`reveal ${visible ? "is-visible" : ""} ${className}`}
    >
      {children}
    </Tag>
  );
}