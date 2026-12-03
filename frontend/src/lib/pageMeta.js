// Small helpers for what search engines read in the page <head> (Module 27).
// Google runs the site's JavaScript, so it sees these values for every page.

function headTag(selector, create) {
  let tag = document.head.querySelector(selector);
  if (!tag) {
    tag = create();
    document.head.appendChild(tag);
  }
  return tag;
}

// <meta name="description">: the short text under a search result.
export function setDescription(text) {
  const tag = headTag('meta[name="description"]', () => Object.assign(document.createElement("meta"), { name: "description" }));
  tag.setAttribute("content", text);
}

// <link rel="canonical">: "this is the one true address of this page" (without filters in "?...").
export function setCanonical(href) {
  const tag = headTag('link[rel="canonical"]', () => Object.assign(document.createElement("link"), { rel: "canonical" }));
  tag.setAttribute("href", href);
}

// Structured data (schema.org, JSON-LD) that describes the page to search engines.
// It is DATA, not a script the browser runs, so the security policy does not block it.
// data = null removes it.
export function setStructuredData(id, data) {
  const existing = document.getElementById(id);
  if (!data) {
    existing?.remove();
    return;
  }
  const tag = existing || Object.assign(document.createElement("script"), { id, type: "application/ld+json" });
  tag.textContent = JSON.stringify(data);
  if (!existing) document.head.appendChild(tag);
}

// "A fully funded master's scholarship in Germany..." -> at most ~155 characters, cut at a word.
export function shortText(text, max = 155) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).replace(/\s+\S*$/, "")}…`;
}
