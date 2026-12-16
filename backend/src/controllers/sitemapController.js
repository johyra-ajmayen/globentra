import Opportunity from "../models/opportunity.js";
import { primaryClientUrl } from "../config/env.js";

// GET /api/sitemap.xml  (Module 27)
// The list of public pages search engines may visit: the main public pages plus every PUBLISHED
// opportunity (drafts and archived entries never appear). Addresses use the website's address
// (CLIENT_URL), because that is where people open them. The web host forwards /sitemap.xml here
// (see docs/DEPLOYMENT.md).

const STATIC_PAGES = [
  { path: "/", priority: "1.0" },
  { path: "/opportunities", priority: "0.9" },
  { path: "/destinations", priority: "0.8" },
  { path: "/document-templates", priority: "0.6" },
  { path: "/guidance", priority: "0.6" },
  { path: "/pricing", priority: "0.6" },
  { path: "/services", priority: "0.5" },
  ...["medical", "travel", "jobs", "academic", "relocation"].map((kind) => ({ path: `/services/${kind}`, priority: "0.4" })),
  { path: "/about", priority: "0.5" },
  { path: "/contact", priority: "0.5" },
  { path: "/privacy", priority: "0.3" },
  { path: "/terms", priority: "0.3" },
  { path: "/refund-policy", priority: "0.3" },
  { path: "/photo-credits", priority: "0.2" },
];
const MAX_URLS = 45000; // a sitemap file may list at most 50,000 addresses

// Characters that must be escaped inside XML text.
const xml = (value) =>
  String(value).replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]);

export const getSitemap = async (req, res) => {
  try {
    const site = primaryClientUrl().replace(/\/+$/, "");
    const opportunities = await Opportunity.find({ status: "published" })
      .select("_id updatedAt")
      .sort({ updatedAt: -1 })
      .limit(MAX_URLS)
      .lean();
    // Country guides (Phase 4): one page per country with published opportunities.
    const countries = (await Opportunity.distinct("country", { status: "published" })).sort();

    const entry = (loc, { lastmod, priority }) =>
      `  <url>\n    <loc>${xml(loc)}</loc>\n` +
      (lastmod ? `    <lastmod>${new Date(lastmod).toISOString()}</lastmod>\n` : "") +
      `    <priority>${priority}</priority>\n  </url>`;

    const body = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...STATIC_PAGES.map((page) => entry(`${site}${page.path}`, { priority: page.priority })),
      ...countries.map((c) => entry(`${site}/destinations/${encodeURIComponent(c)}`, { priority: "0.7" })),
      ...opportunities.map((o) => entry(`${site}/opportunities/${o._id}`, { lastmod: o.updatedAt, priority: "0.8" })),
      "</urlset>",
      "",
    ].join("\n");

    res.set("Cache-Control", "public, max-age=3600"); // search engines may keep it for an hour
    res.type("application/xml").send(body);
  } catch (error) {
    console.error("Sitemap error:", error.message);
    res.status(500).type("text/plain").send("Could not build the sitemap");
  }
};
