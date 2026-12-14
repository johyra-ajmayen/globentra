import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router";

// Where a page starts when a link opens it:
// - a new page starts at the top (otherwise it would open as far down as the last one was);
// - a link to a part of a page ("/services/medical#ask", "/settings#study-profile") scrolls to
//   that part, once it has appeared (pages load their code and data first);
// - Back and Forward are left to the browser, which returns to where the person was.
export default function ScrollManager() {
  const { pathname, hash } = useLocation();
  const type = useNavigationType();
  const firstLoad = useRef(true);

  useEffect(() => {
    const first = firstLoad.current;
    firstLoad.current = false;
    if (!hash) {
      if (!first && type !== "POP") window.scrollTo(0, 0);
      return undefined;
    }
    if (!first && type === "POP") return undefined;
    const id = decodeURIComponent(hash.slice(1));
    let tries = 0;
    const timer = setInterval(() => {
      const target = document.getElementById(id);
      tries += 1;
      if (target || tries > 30) {
        clearInterval(timer);
        target?.scrollIntoView({ block: "start" });
      }
    }, 100);
    return () => clearInterval(timer);
  }, [pathname, hash, type]);

  return null;
}
