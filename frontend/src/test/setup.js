// Runs before every frontend test file.
import "@testing-library/jest-dom/vitest"; // adds checks like expect(el).toBeInTheDocument()
import { afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();                // remove whatever the test drew on the page
  localStorage.clear();     // no login token carried into the next test
  sessionStorage.clear();
  vi.unstubAllGlobals();    // put back the real fetch etc.
});

// jsdom has no <dialog> methods yet; give them a minimal, honest version for tests.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close = function close() { this.removeAttribute("open"); };
}
