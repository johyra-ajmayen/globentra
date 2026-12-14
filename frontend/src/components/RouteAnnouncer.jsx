import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { SITE_NAME, pageNameFor } from "../lib/pageTitles";
import { useLanguage } from "../context/LanguageContext";
import { translateTitle } from "../i18n/translate";
import { setCanonical, setDescription, setStructuredData } from "../lib/pageMeta";
import { serviceByKind } from "../lib/services";

// Page descriptions shown under search results, by the page's English name (lib/pageTitles.js).
const DESCRIPTIONS = {
  "Explore opportunities": "meta.explore",
  "Document templates": "meta.templates",
  "FAQs & guidance": "meta.guidance",
  "Photo credits": "meta.credits",
};

// The services list and each service page have their own description ("/services/medical" ->
// "meta.services.medical"); an unknown service gets the general one.
function descriptionKey(pathname) {
  if (pathname === "/services") return "meta.services";
  const kind = pathname.match(/^\/services\/([^/]+)$/)?.[1];
  if (kind) return serviceByKind(kind) ? `meta.services.${kind}` : "meta.default";
  return DESCRIPTIONS[pageNameFor(pathname)] || "meta.default";
}

// On every page change (a new address path, not just new filters in the "?…" part):
// 1. sets the browser-tab title (WCAG 2.4.2 "Page Titled"), in the chosen language,
// 2. tells screen-reader users which page opened (a polite announcement),
// 3. moves keyboard focus to the start of the page content, as a normal page load would.
// The first load is left alone: browsers already read the title and start at the top.
// Switching the language only updates the title (no announcement, focus stays on the switch).
export default function RouteAnnouncer() {
  const { pathname } = useLocation();
  const { lang, t } = useLanguage();
  const [message, setMessage] = useState("");
  const firstLoad = useRef(true);

  // The page name in the chosen language, e.g. "সুযোগ খুঁজুন"; null on the homepage.
  const name = translateTitle(lang, pageNameFor(pathname));

  // 1. The title: on a new page AND when the language changes.
  useEffect(() => {
    document.title = name ? `${name} · ${SITE_NAME}` : t("page.homeTitle");
  }, [name, t]);

  // 1b. For search engines (Module 27): the page description, the canonical address, and on the
  // homepage a short description of GLOBENTRA itself. An opportunity's page writes its own
  // description once its content has loaded.
  useEffect(() => {
    if (!pathname.startsWith("/opportunities/")) setDescription(t(descriptionKey(pathname)));
    setCanonical(`${window.location.origin}${pathname}`);
    setStructuredData("ld-organization", pathname === "/" ? {
      "@context": "https://schema.org",
      "@type": "EducationalOrganization",
      name: SITE_NAME,
      url: `${window.location.origin}/`,
      logo: `${window.location.origin}/apple-touch-icon.png`,
      description: t("meta.default"),
    } : null);
  }, [pathname, t]);

  // 2 + 3. Announcement and focus: only on a new page.
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      return;
    }
    setMessage(t("page.announce", { name: name || t("page.home") }));
    // Wait a moment: the new page may still be loading its code.
    const timer = setTimeout(() => {
      const main = document.getElementById("main-content");
      if (main && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
    }, 100);
    return () => clearTimeout(timer);
    // Only the path: a language switch must not announce a "new page" or move focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="route-announcer">
      {message}
    </div>
  );
}
