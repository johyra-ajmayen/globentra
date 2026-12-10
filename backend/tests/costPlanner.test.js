// Cost planner (Phase 5): one-time costs on country guides, the public planner figures, and
// a student's saved plans (own only, max 10, removed with the account, in the data export).
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, CountryGuide, CostPlan;
before(async () => {
  app = await startTestApp();
  ({ default: CountryGuide } = await import("../src/models/countryGuide.js"));
  ({ default: CostPlan } = await import("../src/models/costPlan.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const blockedAccount = { labelEn: "Blocked account (proof of funds)", labelBn: "ব্লকড অ্যাকাউন্ট", amount: 11904, currency: "EUR", proofOfFunds: true };
const visaFee = { labelEn: "Visa fee", labelBn: "ভিসা ফি", amount: 75, currency: "EUR" };
const flight = { labelEn: "Flight from Dhaka", amount: 90000, currency: "BDT" };

const guideBody = (extra = {}) => ({
  country: "Germany", en: { summary: "Low or no tuition at public universities." },
  costCurrency: "EUR", tuitionFrom: 0, tuitionTo: 3000, livingPerYear: 11904,
  oneTimeCosts: [blockedAccount, visaFee, flight],
  sources: [{ label: "DAAD", url: "https://www.daad.de" }], isPublished: true, ...extra,
});

const plan = (extra = {}) => ({
  name: "Germany master's", country: "Germany", currency: "EUR",
  tuitionPerYear: 300, livingPerYear: 11904, years: 2,
  scholarship: { type: "none" },
  oneTimeCosts: [{ label: "Visa fee", amount: 75, currency: "EUR" }, { label: "Blocked account", amount: 11904, currency: "EUR", proofOfFunds: true }],
  ...extra,
});

test("admins add one-time costs to a country guide; bad ones are refused with a clear message", async () => {
  const admin = await createUser({ role: "admin" });
  const created = await request(app).post("/api/admin/country-guides").set("Authorization", admin.auth).send(guideBody());
  assert.equal(created.status, 201, created.body.message);
  assert.equal(created.body.guide.oneTimeCosts.length, 3);
  assert.equal(created.body.guide.oneTimeCosts[0].proofOfFunds, true);
  assert.equal(created.body.guide.oneTimeCosts[2].proofOfFunds, false);

  const id = created.body.guide._id;
  const bad = [
    [{ labelEn: "Visa", amount: 75, currency: "euro" }, /3-letter currency/],
    [{ labelEn: "Visa", amount: -1, currency: "EUR" }, /cannot be negative/],
    [{ labelEn: "", amount: 1, currency: "EUR" }, /English name/],
  ];
  for (const [item, message] of bad) {
    const res = await request(app).put(`/api/admin/country-guides/${id}`).set("Authorization", admin.auth).send({ oneTimeCosts: [item] });
    assert.equal(res.status, 400);
    assert.match(res.body.message, message);
  }
  const tooMany = await request(app).put(`/api/admin/country-guides/${id}`).set("Authorization", admin.auth)
    .send({ oneTimeCosts: Array.from({ length: 13 }, () => visaFee) });
  assert.match(tooMany.body.message, /up to 12/);

  // Editing the costs keeps the rest of the guide.
  const edited = await request(app).put(`/api/admin/country-guides/${id}`).set("Authorization", admin.auth).send({ oneTimeCosts: [visaFee] });
  assert.equal(edited.status, 200);
  assert.equal(edited.body.guide.oneTimeCosts.length, 1);
  assert.equal(edited.body.guide.en.summary, "Low or no tuition at public universities.");

  // Students cannot edit guides.
  const student = await createUser();
  const denied = await request(app).put(`/api/admin/country-guides/${id}`).set("Authorization", student.auth).send({ oneTimeCosts: [] });
  assert.equal(denied.status, 403);
});

test("the public planner figures: published guides with costs only, plus the exchange rates and their date", async () => {
  await CountryGuide.create(guideBody());
  await CountryGuide.create(guideBody({ country: "Canada", costCurrency: "CAD", tuitionFrom: 20000, tuitionTo: 35000, livingPerYear: 20635, oneTimeCosts: [] }));
  await CountryGuide.create(guideBody({ country: "Japan", isPublished: false }));                        // a draft
  await CountryGuide.create(guideBody({ country: "Malaysia", costCurrency: "", tuitionFrom: null, tuitionTo: null, livingPerYear: null, oneTimeCosts: [] })); // no figures

  const res = await request(app).get("/api/cost-planner"); // no sign-in needed
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.countries.map((c) => c.country), ["Canada", "Germany"]);
  const germany = res.body.countries[1];
  assert.equal(germany.oneTimeCosts[0].labelBn, "ব্লকড অ্যাকাউন্ট");
  assert.equal(germany.sources[0].url, "https://www.daad.de");
  assert.equal(germany.isPublished, undefined);
  assert.equal(germany.updatedBy, undefined);
  assert.equal(res.body.rates.BDT, 1);
  assert.ok(res.body.rates.EUR > 100);
  assert.match(res.body.ratesChecked, /^\d{4}-\d{2}/);
});

test("students save, list, change and delete their own plans", async () => {
  const student = await createUser();
  const saved = await request(app).post("/api/cost-plans").set("Authorization", student.auth).send(plan());
  assert.equal(saved.status, 201, saved.body.message);
  const id = saved.body.plan._id;
  assert.equal(saved.body.plan.oneTimeCosts[1].proofOfFunds, true);
  assert.equal(saved.body.plan.user, String(student.user._id));

  const changed = await request(app).put(`/api/cost-plans/${id}`).set("Authorization", student.auth)
    .send(plan({ name: "With DAAD", scholarship: { type: "partial", coversPerYear: 300 }, country: undefined }));
  assert.equal(changed.status, 200, changed.body.message);
  assert.equal(changed.body.plan.name, "With DAAD");
  assert.equal(changed.body.plan.scholarship.coversPerYear, 300);
  assert.equal(changed.body.plan.country, ""); // a replaced plan does not keep old fields

  const list = await request(app).get("/api/cost-plans").set("Authorization", student.auth);
  assert.equal(list.body.plans.length, 1);
  assert.equal(list.body.max, 10);

  const removed = await request(app).delete(`/api/cost-plans/${id}`).set("Authorization", student.auth);
  assert.equal(removed.status, 200);
  assert.equal(await CostPlan.countDocuments(), 0);
});

test("plans are private: nobody else sees, changes or deletes them; signing in is required", async () => {
  const owner = await createUser();
  const other = await createUser();
  const { body } = await request(app).post("/api/cost-plans").set("Authorization", owner.auth).send(plan());
  const id = body.plan._id;

  assert.equal((await request(app).get("/api/cost-plans").set("Authorization", other.auth)).body.plans.length, 0);
  assert.equal((await request(app).put(`/api/cost-plans/${id}`).set("Authorization", other.auth).send(plan({ name: "Mine now" }))).status, 404);
  assert.equal((await request(app).delete(`/api/cost-plans/${id}`).set("Authorization", other.auth)).status, 404);
  assert.equal((await request(app).get("/api/cost-plans")).status, 401);
  assert.equal((await request(app).post("/api/cost-plans").send(plan())).status, 401);
  assert.equal((await CostPlan.findById(id)).name, "Germany master's");
});

test("plan checks: clear messages, at most 10 plans", async () => {
  const student = await createUser();
  const send = (body) => request(app).post("/api/cost-plans").set("Authorization", student.auth).send(body);
  const cases = [
    [plan({ name: "" }), /name/],
    [plan({ years: 0 }), /at least half a year/],
    [plan({ years: 9 }), /8 years at most/],
    [plan({ tuitionPerYear: -5 }), /cannot be negative/],
    [plan({ currency: "euros" }), /currency/],
    [plan({ scholarship: { type: "maybe" } }), /scholarship type/],
    [plan({ opportunity: "not-an-id" }), /Invalid listing/],
    [plan({ user: "someone-else" }), /Unrecognized key/i],
  ];
  for (const [body, message] of cases) {
    const res = await send(body);
    assert.equal(res.status, 400, `expected 400 for ${JSON.stringify(body).slice(0, 80)}`);
    assert.match(res.body.message, message);
  }
  for (let i = 0; i < 10; i += 1) assert.equal((await send(plan({ name: `Plan ${i}` }))).status, 201);
  const eleventh = await send(plan({ name: "One more" }));
  assert.equal(eleventh.status, 400);
  assert.match(eleventh.body.message, /up to 10 plans/);
});

test("plans are in the data export and removed with the account", async () => {
  const student = await createUser();
  await request(app).post("/api/cost-plans").set("Authorization", student.auth).send(plan());
  const exported = await request(app).get("/api/account/export").set("Authorization", student.auth);
  assert.equal(exported.status, 200);
  const data = JSON.parse(exported.text);
  assert.equal(data.costPlans.length, 1);
  assert.equal(data.costPlans[0].name, "Germany master's");
  assert.equal(data.costPlans[0].user, undefined);

  const { removeUserAndData } = await import("../src/utils/accountDeletion.js");
  await removeUserAndData(student.user._id);
  assert.equal(await CostPlan.countDocuments(), 0);
});
