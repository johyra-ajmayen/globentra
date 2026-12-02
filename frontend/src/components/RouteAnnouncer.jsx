import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { fullTitle, pageNameFor } from "../lib/pageTitles";

// On every page change (a new address path, not just new filters in the "?…" part):
// 1. sets the browser-tab title (WCAG 2.4.2 "Page Titled"),
// 2. tells screen-reader users which page opened (a polite announcement),
// 3. moves keyboard focus to the start of the page content, as a normal page load would.
// The first load is left alone: browsers already read the title and start at the top.
export default function RouteAnnouncer() {
  const { pathname } = useLocation();
  const [message, setMessage] = useState("");
  const firstLoad = useRef(true);

  useEffect(() => {
    const name = pageNameFor(pathname);
    document.title = fullTitle(name);

    if (firstLoad.current) {
      firstLoad.current = false;
      return;
    }
    setMessage(`${name || "Home"} page`);
    // Wait a moment: the new page may still be loading its code.
    const timer = setTimeout(() => {
      const main = document.getElementById("main-content");
      if (main && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
    }, 100);
    return () => clearTimeout(timer);
  }, [pathname]);

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="route-announcer">
      {message}
    </div>
  );
}
