// Runs before every frontend test file.
import "@testing-library/jest-dom/vitest"; // adds checks like expect(el).toBeInTheDocument()
import { afterEach, vi } from "vitest";
import { cleanup, configure } from "@testing-library/react";
import { clearSiteInfoCache } from "../lib/siteInfo";
import { loadLanguage } from "../i18n/translate";

// Bangla is normally downloaded only when used (task 12). Tests have it ready from the start, so
// Bangla pages draw at once; i18n/lazyLanguage.test.jsx checks the download itself.
await loadLanguage("bn");

// How long "findBy..." / "waitFor" wait for the page to update. The default (1 s) is too short
// on a busy machine or a CI runner for chains like "restore login -> show bell -> load count";
// a test that can pass still finishes as soon as the page is ready.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  cleanup();                // remove whatever the test drew on the page
  localStorage.clear();     // no login token carried into the next test
  sessionStorage.clear();
  vi.unstubAllGlobals();    // put back the real fetch etc.
  clearSiteInfoCache();     // contact details are loaded once per visit; each test is a new visit
});

// Browser features jsdom does not have, used when the WHOLE app is drawn (accessibility tests):
// the light/dark preference, scroll-in animations, and smooth scrolling. Harmless stand-ins.
if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false, media: query, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
  });
}
if (!window.IntersectionObserver) {
  window.IntersectionObserver = class {
    constructor(callback) { this.callback = callback; }
    observe(target) { this.callback([{ isIntersecting: true, target }], this); } // "already visible"
    unobserve() {}
    disconnect() {}
    takeRecords() { return []; }
  };
}
window.scrollTo = () => {};
Element.prototype.scrollIntoView = function scrollIntoView() {};

// jsdom has no <dialog> methods yet; give them a minimal, honest version for tests.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function close() { this.removeAttribute("open"); };
}
