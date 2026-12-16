// Module 27: the sitemap search engines read.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase } from "./helpers.js";

let app, Opportunity;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const make = (title, status) =>
  Opportunity.create({
    title, type: "scholarship", country: "Germany", status,
    description: "A long enough description for testing.", officialLink: "https://example.com",
  });

test("lists the public pages and every published opportunity, on the website's address", async () => {
  const published = await make("Published one", "published");
  const draft = await make("Draft one", "draft");
  const archived = await make("Archived one", "archived");

  const res = await request(app).get("/api/sitemap.xml");
  assert.equal(res.status, 200);
  assert.match(res.headers["content-type"], /application\/xml/);
  assert.match(res.headers["cache-control"], /max-age=3600/);
  const xml = res.text;
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  // CLIENT_URL in the tests is http://localhost:5173
  assert.match(xml, /<loc>http:\/\/localhost:5173\/<\/loc>/);
  assert.match(xml, /<loc>http:\/\/localhost:5173\/opportunities<\/loc>/);
  assert.match(xml, new RegExp(`<loc>http://localhost:5173/opportunities/${published._id}</loc>\\n    <lastmod>\\d{4}-\\d\\d-\\d\\dT`));
  assert.doesNotMatch(xml, new RegExp(String(draft._id)));
  assert.doesNotMatch(xml, new RegExp(String(archived._id)));
  // No private areas.
  assert.doesNotMatch(xml, /dashboard|admin|settings|applications/);
  assert.match(xml, /<loc>http:\/\/localhost:5173\/pricing<\/loc>/);
  assert.match(xml, /<loc>http:\/\/localhost:5173\/refund-policy<\/loc>/);
  assert.match(xml, /<loc>http:\/\/localhost:5173\/about<\/loc>/);
  // Country guides: one per country with published opportunities (here only Germany).
  assert.deepEqual(xml.match(/\/destinations\/[^<]+/g), ["/destinations/Germany"]);
  assert.match(xml, /<loc>http:\/\/localhost:5173\/destinations<\/loc>/); // the countries page
  assert.equal((xml.match(/<url>/g) || []).length, 18 + 1 + 1); // 18 pages (incl. /services, 5 service pages and /destinations) + 1 country + 1 opportunity
});
