// Phase 1, task 8: admin-editable country guides in English and Bangla.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { readFile } from "node:fs/promises";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { countryGuideCreateSchema } from "../src/validators/countryGuideValidators.js";

let app, AuditLog, admin, student;
before(async () => {
  app = await startTestApp();
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  const { default: CountryGuide } = await import("../src/models/countryGuide.js");
  await CountryGuide.init(); // the unique index must exist before the duplicate test
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
  student = await createUser();
});

const GUIDE = {
  country: "Germany",
  en: { summary: "Public universities charge little or no tuition.", visaSteps: ["Get an admission letter", "Open a blocked account"] },
  costCurrency: "EUR", tuitionFrom: 0, tuitionTo: 3000, livingPerYear: 11904,
  sources: [{ label: "Federal Foreign Office", url: "https://www.auswaertiges-amt.de/" }],
};
const as = (who) => ({
  post: (path, body) => request(app).post(`/api/admin/country-guides${path}`).set("Authorization", who.auth).send(body),
  put: (path, body) => request(app).put(`/api/admin/country-guides${path}`).set("Authorization", who.auth).send(body),
  get: (path = "") => request(app).get(`/api/admin/country-guides${path}`).set("Authorization", who.auth),
  del: (path) => request(app).delete(`/api/admin/country-guides${path}`).set("Authorization", who.auth),
});
const publicGuide = (country) => request(app).get(`/api/country-guides/${encodeURIComponent(country)}`);

test("only admins can manage guides", async () => {
  assert.equal((await request(app).get("/api/admin/country-guides")).status, 401);
  assert.equal((await as(student).get()).status, 403);
  assert.equal((await as(student).post("", GUIDE)).status, 403);
});

test("a draft stays private until it is published; the public sees it with rough taka amounts", async () => {
  const created = await as(admin).post("", GUIDE);
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const id = created.body.guide._id;
  assert.equal(created.body.guide.isPublished, false);
  assert.ok(created.body.gaps.bn.includes("summary")); // the Bangla text is still missing
  assert.equal((await publicGuide("Germany")).status, 404);

  const published = await as(admin).put(`/${id}`, { isPublished: true, checkedAt: "2026-12-07" });
  assert.equal(published.status, 200, JSON.stringify(published.body));

  const res = await publicGuide("germany"); // any capitalisation
  assert.equal(res.status, 200);
  assert.equal(res.body.guide.en.summary, GUIDE.en.summary);
  assert.equal(res.body.guide.bdt.livingPerYear, 11904 * 140);
  assert.equal(res.body.guide.updatedBy, undefined);
  const list = await request(app).get("/api/country-guides");
  assert.deepEqual(list.body.guides.map((g) => g.country), ["Germany"]);

  // Every change is in the activity log.
  assert.deepEqual((await AuditLog.find({ targetType: "country-guide" }).lean()).map((a) => a.action).sort(), ["countryGuide.create", "countryGuide.update"]);
});

test("editing one language part keeps the rest of that language", async () => {
  const { body } = await as(admin).post("", GUIDE);
  const res = await as(admin).put(`/${body.guide._id}`, { en: { costs: "Living costs are about 992 euros a month." }, bn: { summary: "সরকারি বিশ্ববিদ্যালয়ে টিউশন খুব কম।" } });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.guide.en.summary, GUIDE.en.summary); // not wiped
  assert.deepEqual(res.body.guide.en.visaSteps, GUIDE.en.visaSteps);
  assert.equal(res.body.guide.en.costs, "Living costs are about 992 euros a month.");
  assert.equal(res.body.guide.bn.summary, "সরকারি বিশ্ববিদ্যালয়ে টিউশন খুব কম।");
});

test("bad input is refused with a clear message", async () => {
  const bad = async (body, pattern) => {
    const res = await as(admin).post("", body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.match(res.body.message, pattern);
  };
  await bad({ ...GUIDE, sources: [{ label: "Bad", url: "javascript:alert(1)" }] }, /https/);
  await bad({ ...GUIDE, tuitionFrom: 5000, tuitionTo: 1000 }, /cannot be lower/);
  await bad({ ...GUIDE, costCurrency: "" }, /currency/);
  await bad({ ...GUIDE, en: { summary: "ok", secret: "x" } }, /./); // unknown parts refused
  await bad({ ...GUIDE, isPublished: true, sources: [] }, /source/);
  await bad({ country: "Japan", isPublished: true, sources: GUIDE.sources }, /English summary/);

  assert.equal((await as(admin).post("", GUIDE)).status, 201);
  assert.equal((await as(admin).post("", { ...GUIDE, country: "GERMANY" })).status, 409); // one guide per country
  assert.equal((await as(admin).put("/not-an-id", { isPublished: false })).status, 400);
});

test("a guide can be deleted", async () => {
  const { body } = await as(admin).post("", GUIDE);
  assert.equal((await as(admin).del(`/${body.guide._id}`)).status, 200);
  assert.equal((await as(admin).get(`/${body.guide._id}`)).status, 404);
});

test("the starter guides for seven countries are valid and complete in both languages", async () => {
  const guides = JSON.parse(await readFile(new URL("../src/seed/guides/country-guides.json", import.meta.url), "utf8"));
  assert.deepEqual(guides.map((g) => g.country).sort(), ["Australia", "Canada", "Germany", "Japan", "Malaysia", "United Kingdom", "United States"]);
  for (const guide of guides) {
    const parsed = countryGuideCreateSchema.safeParse(guide);
    assert.ok(parsed.success, `${guide.country}: ${parsed.error?.issues[0].message}`);
    assert.equal(guide.isPublished, undefined, `${guide.country} must be imported as a draft`);
    for (const lang of ["en", "bn"]) {
      for (const part of ["summary", "costs", "englishTests", "visaSteps", "timeline", "paperwork", "visaChecklist", "housingTips", "preDeparture"]) {
        const value = guide[lang][part];
        assert.ok(Array.isArray(value) ? value.length >= 3 : value.length > 20, `${guide.country} ${lang}.${part}`);
      }
      assert.equal(guide.en.visaSteps.length, guide.bn.visaSteps.length, `${guide.country}: same number of visa steps`);
      // After an offer: item N in Bangla translates item N in English (ticks follow the English text).
      for (const part of ["visaChecklist", "housingTips", "preDeparture"]) {
        assert.equal(guide.en[part].length, guide.bn[part].length, `${guide.country}: same number of ${part}`);
        assert.ok(guide.bn[part].every((item) => /[ঀ-৿]/.test(item)), `${guide.country}: ${part} in Bangla`);
      }
    }
    assert.ok(guide.sources.length >= 1 && guide.sources.every((s) => s.url.startsWith("https://")), guide.country);
  }
});

test("filling the after-offer lists of existing guides: only empty lists, nothing else changes, and it can be undone", async () => {
  const { default: CountryGuide } = await import("../src/models/countryGuide.js");
  const { planAfterOfferFill, applyAfterOfferFill, rollbackAfterOfferFill } = await import("../src/utils/fillAfterOffer.js");
  const starters = JSON.parse(await readFile(new URL("../src/seed/guides/country-guides.json", import.meta.url), "utf8"));
  const checkedAt = new Date("2026-11-01T00:00:00Z");
  const germany = await CountryGuide.create({ ...GUIDE, isPublished: true, checkedAt });
  // An admin already wrote housing tips for Japan: they must stay.
  const japan = await CountryGuide.create({ country: "japan", en: { housingTips: ["Our own tip"] }, bn: { housingTips: ["আমাদের টিপ"] } });
  const before = (await CountryGuide.findById(germany._id).lean()).updatedAt;

  const plan = await planAfterOfferFill(starters);
  assert.deepEqual(plan.map((p) => p.country).sort(), ["Germany", "japan"]); // only guides that exist
  assert.deepEqual(Object.keys(plan.find((p) => p.country === "japan").parts).sort(), ["preDeparture", "visaChecklist"]);
  assert.equal(await CountryGuide.countDocuments(), 2); // planning changes nothing
  assert.equal((await CountryGuide.findById(germany._id).lean()).en.visaChecklist.length, 0);

  assert.equal(await applyAfterOfferFill(plan), 5);
  const g = await CountryGuide.findById(germany._id).lean();
  const deStarter = starters.find((s) => s.country === "Germany");
  assert.deepEqual(g.en.visaChecklist, deStarter.en.visaChecklist);
  assert.deepEqual(g.bn.preDeparture, deStarter.bn.preDeparture);
  assert.equal(g.en.summary, GUIDE.en.summary); // the rest is untouched
  assert.equal(g.isPublished, true);
  assert.equal(g.checkedAt.toISOString(), checkedAt.toISOString());
  assert.equal(g.updatedAt.toISOString(), before.toISOString());
  const j = await CountryGuide.findById(japan._id).lean();
  assert.deepEqual(j.en.housingTips, ["Our own tip"]);
  assert.ok(j.en.visaChecklist.length > 0);
  assert.equal(await applyAfterOfferFill(plan), 0); // running it twice adds nothing

  // Undo: an admin edited Germany's checklist since, so that one list is kept.
  await CountryGuide.updateOne({ _id: germany._id }, { $set: { "en.visaChecklist": ["Edited by an admin"], "bn.visaChecklist": ["অ্যাডমিন বদলেছেন"] } });
  assert.equal(await rollbackAfterOfferFill(plan), 4);
  const after = await CountryGuide.findById(germany._id).lean();
  assert.deepEqual(after.en.visaChecklist, ["Edited by an admin"]);
  assert.deepEqual(after.en.housingTips, []);
  assert.deepEqual((await CountryGuide.findById(japan._id).lean()).en.housingTips, ["Our own tip"]);
});
