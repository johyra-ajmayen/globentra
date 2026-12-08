// Phase 3, task 14: after an offer, the visa checklist, housing tips and pre-departure checklist,
// from the country guide (or general lists), with the student's own ticks.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { GENERAL_LISTS, buildAfterOffer, itemId } from "../src/utils/afterOffer.js";

let app, Application, CountryGuide, admin, student, other;
before(async () => {
  app = await startTestApp();
  ({ default: Application } = await import("../src/models/application.js"));
  ({ default: CountryGuide } = await import("../src/models/countryGuide.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
  student = await createUser();
  other = await createUser();
});

const GERMANY = {
  country: "Germany",
  isPublished: true,
  sources: [{ label: "Federal Foreign Office", url: "https://www.auswaertiges-amt.de/" }],
  en: { summary: "Low tuition.", visaChecklist: ["Open a blocked account", "Book a visa appointment at the German embassy in Dhaka"], preDeparture: ["Register your address within two weeks"] },
  bn: { summary: "কম টিউশন।", visaChecklist: ["ব্লকড অ্যাকাউন্ট খুলুন", "ঢাকায় জার্মান দূতাবাসে ভিসা অ্যাপয়েন্টমেন্ট বুক করুন"] },
};
const makeApp = (who, fields = {}) =>
  Application.create({ user: who.user._id, title: "DAAD Scholarship", country: "Germany", status: "offer", ...fields });
const get = (who, id) => request(app).get(`/api/applications/${id}/after-offer`).set("Authorization", who.auth);
const tick = (who, id, body) => request(app).patch(`/api/applications/${id}/after-offer`).set("Authorization", who.auth).send(body);

test("the lists come from the country's published guide; missing parts use the general lists", async () => {
  await CountryGuide.create(GERMANY);
  const application = await makeApp(student, { country: "germany" }); // any capitals
  const res = await get(student, application._id);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.guide.country, "Germany");
  assert.equal(res.body.guide.sources[0].label, "Federal Foreign Office");

  const [visa, housing, departure] = res.body.sections;
  assert.deepEqual([visa.key, housing.key, departure.key], ["visa", "housing", "departure"]);
  assert.equal(visa.source, "country");
  assert.deepEqual(visa.items.map((i) => i.en), GERMANY.en.visaChecklist);
  assert.equal(visa.items[1].bn, GERMANY.bn.visaChecklist[1]);
  assert.equal(housing.source, "general"); // the guide has no housing tips yet
  assert.equal(housing.kind, "tips");
  assert.equal(housing.items.length, GENERAL_LISTS.housing.en.length);
  assert.equal(departure.source, "country");
  assert.equal(departure.items[0].bn, ""); // no Bangla yet: the page shows the English
  assert.deepEqual(res.body.progress, { done: 0, total: 3 });
});

test("no guide (or an unpublished one): every part is general, in English and Bangla", async () => {
  await CountryGuide.create({ ...GERMANY, isPublished: false });
  const application = await makeApp(student);
  const res = await get(student, application._id);
  assert.equal(res.status, 200);
  assert.equal(res.body.guide, null);
  assert.ok(res.body.sections.every((s) => s.source === "general"));
  assert.ok(res.body.sections.every((s) => s.items.every((i) => i.en && i.bn)));
  assert.equal(res.body.progress.total, GENERAL_LISTS.visa.en.length + GENERAL_LISTS.departure.en.length);
});

test("ticking saves the student's progress; unticking removes it; tips cannot be ticked", async () => {
  await CountryGuide.create(GERMANY);
  const application = await makeApp(student);
  const id = itemId("visa", GERMANY.en.visaChecklist[0]);

  const res = await tick(student, application._id, { item: id, done: true });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body.progress, { done: 1, total: 3 });
  assert.equal((await get(student, application._id)).body.sections[0].items[0].done, true);

  // Ticking twice keeps one tick.
  assert.deepEqual((await tick(student, application._id, { item: id, done: true })).body.done, [id]);
  assert.deepEqual((await tick(student, application._id, { item: id, done: false })).body.progress, { done: 0, total: 3 });

  const housingId = itemId("housing", GENERAL_LISTS.housing.en[0]);
  assert.equal((await tick(student, application._id, { item: housingId, done: true })).status, 400);
  assert.equal((await tick(student, application._id, { item: itemId("visa", "not on the list"), done: true })).status, 400);
  assert.equal((await tick(student, application._id, { item: id, done: "yes" })).status, 400);
  assert.equal((await tick(student, application._id, { item: id, done: true, extra: 1 })).status, 400);
});

test("a tick follows its item's English text: reordering keeps it, rewriting drops it", async () => {
  const guide = await CountryGuide.create(GERMANY);
  const application = await makeApp(student);
  const first = itemId("visa", GERMANY.en.visaChecklist[0]);
  await tick(student, application._id, { item: first, done: true });

  await CountryGuide.updateOne({ _id: guide._id }, { $set: { "en.visaChecklist": [...GERMANY.en.visaChecklist].reverse() } });
  let visa = (await get(student, application._id)).body.sections[0];
  assert.equal(visa.items.find((i) => i.id === first).done, true);

  await CountryGuide.updateOne({ _id: guide._id }, { $set: { "en.visaChecklist": ["A rewritten step", GERMANY.en.visaChecklist[1]] } });
  visa = (await get(student, application._id)).body.sections[0];
  assert.ok(visa.items.every((i) => !i.done));
  // The next tick also clears the old, no-longer-listed id from the record.
  const second = itemId("visa", GERMANY.en.visaChecklist[1]);
  assert.deepEqual((await tick(student, application._id, { item: second, done: true })).body.done, [second]);
});

test("only the owner, and only once the status is Offer", async () => {
  const application = await makeApp(student);
  assert.equal((await request(app).get(`/api/applications/${application._id}/after-offer`)).status, 401);
  assert.equal((await get(other, application._id)).status, 404);
  assert.equal((await tick(other, application._id, { item: itemId("visa", GENERAL_LISTS.visa.en[0]), done: true })).status, 404);
  assert.equal((await get(admin, application._id)).status, 404); // private even from admins' own accounts
  assert.equal((await get(student, "not-an-id")).status, 400);

  const planning = await makeApp(student, { status: "submitted", title: "Another" });
  const res = await get(student, planning._id);
  assert.equal(res.status, 409);
  assert.match(res.body.message, /status is Offer/);
});

test("the general lists are complete in both languages, and their ids are unique", () => {
  for (const [key, lists] of Object.entries(GENERAL_LISTS)) {
    assert.equal(lists.en.length, lists.bn.length, `${key}: same number of items`);
    assert.ok(lists.bn.every((text) => /[ঀ-৿]/.test(text)), `${key}: the Bangla list is in Bangla`);
  }
  const ids = buildAfterOffer(null).sections.flatMap((s) => s.items.map((i) => i.id));
  assert.equal(new Set(ids).size, ids.length);
});

test("admins can write the after-offer parts of a guide", async () => {
  const created = await request(app).post("/api/admin/country-guides").set("Authorization", admin.auth)
    .send({ country: "Japan", en: { housingTips: ["Ask about dormitories"] }, bn: { housingTips: ["ডরমিটরির কথা জিজ্ঞেস করুন"] } });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.deepEqual(created.body.guide.en.housingTips, ["Ask about dormitories"]);
  assert.ok(created.body.gaps.en.includes("visaChecklist")); // still empty, so listed as a gap
  assert.ok(!created.body.gaps.en.includes("housingTips"));
});
