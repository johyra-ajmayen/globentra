// Small helpers shared by the controllers (before, each controller had its own copy).

// Only accept plain text from the URL. Without this, a request like ?type[$ne]=x
// could slip a MongoDB operator into our query (NoSQL injection).
// Anything that is not a string (an object, an array) becomes "".
export const text = (value) => (typeof value === "string" ? value.trim() : "");

// Removes keys whose value is undefined, so a field that was "not sent" never
// overwrites saved data in a partial update.
export const stripUndefined = (object) =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));

// "Master's Programs!" -> "master-s-programs": a short, URL-safe identifier.
export const slugify = (value) =>
  String(value).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
