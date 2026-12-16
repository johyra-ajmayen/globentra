// Options of a service (Phase 6): the public list, Admin -> Service options, the starter set,
// and asking about an option.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, ServiceOption, Notification, AuditLog, seed;
let admin;

before(async () => {
  app = await startTestApp();
  ({ default: ServiceOption } = await import("../src/models/serviceOption.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  seed = await import("../src/utils/serviceOptionsSeed.js");
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
});

const asAdmin = (req) => req.set("Authorization", admin.auth);
const knee = {
  service: "medical", title: "Knee replacement in Chennai", country: "India", city: "Chennai",
  summary: "Recognised private hospitals compared for you.", includes: ["A shortlist of 3 hospitals", "Visa invitation letter"],
  costFrom: 600000, costTo: 900000, costNote: "Surgery and stay", duration: "2 to 3 weeks", tag: "Popular",
};

test("visitors see only published options of the chosen service, in order, without admin fields", async () => {
  await ServiceOption.create({ ...knee, sortOrder: 2 });
  await ServiceOption.create({ ...knee, title: "Heart check-up in Bangkok", country: "Thailand", sortOrder: 1 });
  await ServiceOption.create({ ...knee, title: "Hidden one", status: "draft" });
  await ServiceOption.create({ ...knee, service: "travel", title: "Malaysia holiday" });

  const res = await request(app).get("/api/services/options?service=medical");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.options.map((o) => o.title), ["Heart check-up in Bangkok", "Knee replacement in Chennai"]);
  const [first] = res.body.options;
  assert.equal(first.costFrom, 600000);
  assert.deepEqual(first.includes, ["A shortlist of 3 hospitals", "Visa invitation letter"]);
  for (const hidden of ["status", "sample", "createdBy", "sortOrder"]) assert.equal(hidden in first, false, hidden);

  assert.equal((await request(app).get("/api/services/options?service=spaceflight")).status, 400);
});

test("a country page gets every service's published options in that country", async () => {
  await ServiceOption.create(knee);
  await ServiceOption.create({ ...knee, service: "travel", title: "Kerala backwaters trip", country: "india" });
  await ServiceOption.create({ ...knee, title: "Hidden in India", status: "draft" });
  await ServiceOption.create({ ...knee, title: "Heart check-up in Bangkok", country: "Thailand" });
  await ServiceOption.create({ ...knee, title: "Indiana clinic", country: "Indiana" }); // not a partial match

  const res = await request(app).get("/api/services/options?country=India");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.options.map((o) => o.title).sort(), ["Kerala backwaters trip", "Knee replacement in Chennai"]);
  assert.ok(res.body.options.every((o) => o.service && o._id));
  // Both: one service in one country.
  const both = await request(app).get("/api/services/options?service=travel&country=India");
  assert.deepEqual(both.body.options.map((o) => o.title), ["Kerala backwaters trip"]);
  // Neither, or a regex trick, gives nothing extra.
  assert.equal((await request(app).get("/api/services/options")).status, 400);
  assert.equal((await request(app).get("/api/services/options?country=.*")).body.options.length, 0);
});

test("admins add, edit, hide and delete options; bad input is refused; every change is logged", async () => {
  let res = await asAdmin(request(app).post("/api/admin/service-options")).send(knee);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const id = res.body.option._id;
  assert.equal(res.body.option.status, "published");

  // Refused: costs the wrong way round, too many included items, no summary.
  res = await asAdmin(request(app).post("/api/admin/service-options")).send({ ...knee, costFrom: 900000, costTo: 600000 });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /highest cost/);
  assert.equal((await asAdmin(request(app).post("/api/admin/service-options")).send({ ...knee, includes: Array(9).fill("x") })).status, 400);
  assert.equal((await asAdmin(request(app).post("/api/admin/service-options")).send({ ...knee, summary: "" })).status, 400);

  // An edit changes only what it sends, and the cost check uses the saved other end.
  res = await asAdmin(request(app).patch(`/api/admin/service-options/${id}`)).send({ status: "draft", tag: "" });
  assert.equal(res.status, 200);
  assert.equal(res.body.option.status, "draft");
  assert.equal(res.body.option.title, "Knee replacement in Chennai");
  assert.equal(res.body.option.costTo, 900000);
  res = await asAdmin(request(app).patch(`/api/admin/service-options/${id}`)).send({ costFrom: 1000000 });
  assert.equal(res.status, 400);
  res = await asAdmin(request(app).patch(`/api/admin/service-options/${id}`)).send({ costFrom: null, costTo: null, costNote: "Ask us" });
  assert.equal(res.status, 200);
  assert.equal(res.body.option.costFrom, null);

  res = await asAdmin(request(app).get("/api/admin/service-options?service=medical"));
  assert.equal(res.body.options.length, 1);
  assert.deepEqual(res.body.counts.medical, { total: 1, published: 0 });
  assert.equal((await request(app).get("/api/services/options?service=medical")).body.options.length, 0); // hidden

  assert.equal((await asAdmin(request(app).delete(`/api/admin/service-options/${id}`))).status, 200);
  assert.equal((await asAdmin(request(app).delete(`/api/admin/service-options/${id}`))).status, 404);
  assert.equal((await asAdmin(request(app).patch("/api/admin/service-options/not-an-id")).send({ tag: "x" })).status, 404);
  assert.equal(await AuditLog.countDocuments({ targetType: "service-option" }), 4); // the refused edits are not logged
});

test("students cannot manage options", async () => {
  const student = await createUser();
  assert.equal((await request(app).post("/api/admin/service-options").set("Authorization", student.auth).send(knee)).status, 403);
  assert.equal((await request(app).get("/api/admin/service-options")).status, 401);
});

test("the starter set: realistic, honest, added once and removed without touching admins' own options", async () => {
  // Every starter option is valid, says what its cost covers, and claims no business partnership (a "partner" visa is about a spouse).
  const { serviceOptionSchema } = await import("../src/validators/serviceValidators.js");
  for (const o of seed.SAMPLE_SERVICE_OPTIONS) {
    assert.equal(serviceOptionSchema.safeParse(o).success, true, o.title);
    assert.ok(o.costNote, `${o.title}: says what the estimate covers`);
    assert.equal(/partnership|our partners?|partner (hospital|agenc|compan|universit)/i.test(JSON.stringify(o)), false, o.title);
  }
  for (const kind of ["medical", "travel", "jobs", "academic", "relocation"]) {
    assert.ok(seed.SAMPLE_SERVICE_OPTIONS.filter((o) => o.service === kind).length >= 4, kind);
  }

  await ServiceOption.create({ ...knee, title: "The admin's own option" });
  const added = await seed.addServiceOptionsSample();
  assert.equal(added.options, seed.SAMPLE_SERVICE_OPTIONS.length);
  await assert.rejects(seed.addServiceOptionsSample(), /already on this site/);
  assert.deepEqual(await seed.serviceOptionsSampleStatus(), { sample: added.options, total: added.options + 1, bangla: added.options });
  assert.ok((await request(app).get("/api/services/options?service=jobs")).body.options.length >= 4);

  assert.equal((await seed.removeServiceOptionsSample()).options, added.options);
  assert.deepEqual((await ServiceOption.find().lean()).map((o) => o.title), ["The admin's own option"]);
});

test("the starter set in Bangla: every option has a full, valid Bangla version, also for sites that got them before", async () => {
  const { serviceOptionSchema } = await import("../src/validators/serviceValidators.js");
  const { SAMPLE_OPTIONS_BANGLA } = await import("../src/utils/serviceOptionsBangla.js");
  const BANGLA = /[ঀ-৿]/; // the Bangla letters
  // One Bangla version per starter option, matched by its English title, and none left over.
  assert.deepEqual(Object.keys(SAMPLE_OPTIONS_BANGLA).sort(), seed.SAMPLE_SERVICE_OPTIONS.map((o) => o.title).sort());
  for (const o of seed.SAMPLE_SERVICE_OPTIONS) {
    const bn = SAMPLE_OPTIONS_BANGLA[o.title];
    assert.equal(serviceOptionSchema.safeParse({ ...o, bn }).success, true, o.title);
    for (const key of ["title", "summary", "costNote", "duration"]) assert.match(bn[key], BANGLA, `${o.title}: ${key}`);
    assert.equal(bn.includes.length, o.includes.length, `${o.title}: as many included items`);
    assert.equal(Boolean(bn.tag), Boolean(o.tag), `${o.title}: tag`);
    assert.equal(Boolean(bn.city), Boolean(o.city), `${o.title}: city`);
  }

  // A site that got the starter options before the Bangla versions: --bangla fills them in,
  // but leaves alone an option the admin renamed or translated already.
  await seed.addServiceOptionsSample();
  await ServiceOption.updateMany({ sample: true }, { $set: { bn: { title: "", includes: [] } } });
  await ServiceOption.updateOne({ title: "Postdoc in Germany" }, { $set: { "bn.title": "অ্যাডমিনের অনুবাদ" } });
  await ServiceOption.updateOne({ title: "Umrah with your family" }, { $set: { title: "Umrah (renamed)" } });
  const { options } = await seed.addBanglaToServiceOptionsSample();
  assert.equal(options, seed.SAMPLE_SERVICE_OPTIONS.length - 2);
  assert.equal((await ServiceOption.findOne({ title: "Postdoc in Germany" })).bn.title, "অ্যাডমিনের অনুবাদ");
  assert.equal((await ServiceOption.findOne({ title: "Umrah (renamed)" })).bn.title, "");
  assert.equal((await seed.addBanglaToServiceOptionsSample()).options, 0); // running it again changes nothing

  // Visitors get the Bangla version with the option.
  const [knee] = (await request(app).get("/api/services/options?service=medical")).body.options;
  assert.equal(knee.bn.title, "চেন্নাইয়ে হাঁটু প্রতিস্থাপন");
  assert.equal(knee.bn.includes.length, 5);
});

test("admins save a Bangla version with an option, and can edit it", async () => {
  const bn = { title: "চেন্নাইয়ে হাঁটু প্রতিস্থাপন", summary: "বাংলায় সারসংক্ষেপ", includes: ["হাসপাতালের তালিকা"] };
  let res = await asAdmin(request(app).post("/api/admin/service-options")).send({ ...knee, bn });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.option.bn.title, bn.title);
  assert.equal(res.body.option.bn.costNote, ""); // missing Bangla fields show the English one
  res = await asAdmin(request(app).patch(`/api/admin/service-options/${res.body.option._id}`)).send({ bn: { ...bn, tag: "জনপ্রিয়" } });
  assert.equal(res.status, 200);
  assert.equal(res.body.option.bn.tag, "জনপ্রিয়");
  assert.equal(res.body.option.title, "Knee replacement in Chennai");
  res = await asAdmin(request(app).post("/api/admin/service-options")).send({ ...knee, bn: { title: "ক".repeat(151) } });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /Bangla title/);
});

test("asking about an option: it is saved with the request and named in the admins' alert", async () => {
  const res = await request(app).post("/api/services/interest").send({
    service: "medical", name: "Rahim Uddin", email: "rahim@test.local", option: "Knee replacement in Chennai", message: "For my father, next month.",
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const { default: ServiceInterest } = await import("../src/models/serviceInterest.js");
  assert.equal((await ServiceInterest.findOne().lean()).option, "Knee replacement in Chennai");
  const note = await Notification.findOne({ user: admin.user._id, type: "service-interest" }).lean();
  assert.match(note.message, /^MED-\d+ · Knee replacement in Chennai · For my father/);
});

test("the second set: honest, bilingual, no invented prices, added once without duplicates", async () => {
  const { serviceOptionSchema } = await import("../src/validators/serviceValidators.js");
  const { MORE_SERVICE_OPTIONS } = await import("../src/utils/serviceOptionsMore.js");
  const BANGLA = /[ঀ-৿]/;
  const starterTitles = new Set(seed.SAMPLE_SERVICE_OPTIONS.map((o) => o.title));
  for (const o of MORE_SERVICE_OPTIONS) {
    assert.equal(serviceOptionSchema.safeParse(o).success, true, o.title);
    assert.equal(starterTitles.has(o.title), false, `${o.title}: not already in the starter set`);
    assert.equal(o.costFrom ?? null, null, `${o.title}: no invented price`);
    assert.ok(o.costNote, `${o.title}: says how the price is given`);
    assert.equal(/partnership|our partners?|partner (hospital|agenc|compan|universit)|guarantee/i.test(JSON.stringify(o)), false, o.title);
    for (const key of ["title", "summary", "costNote", "duration"]) assert.match(o.bn[key], BANGLA, `${o.title}: ${key}`);
    assert.equal(o.bn.includes.length, o.includes.length, `${o.title}: as many included items`);
    assert.equal(Boolean(o.bn.city), Boolean(o.city), `${o.title}: city`);
  }
  for (const kind of ["medical", "travel", "jobs", "academic", "relocation"]) {
    assert.ok(MORE_SERVICE_OPTIONS.filter((o) => o.service === kind).length >= 4, kind);
  }

  // An admin already added one of them by hand: it is skipped, not duplicated or overwritten.
  await ServiceOption.create({ ...knee, service: "travel", title: "Dubai city break", summary: "The admin's own words." });
  const first = await seed.addMoreServiceOptions();
  assert.deepEqual(first, { options: MORE_SERVICE_OPTIONS.length - 1, skipped: 1 });
  assert.equal((await ServiceOption.findOne({ title: "Dubai city break" })).summary, "The admin's own words.");
  assert.deepEqual(await seed.addMoreServiceOptions(), { options: 0, skipped: MORE_SERVICE_OPTIONS.length });

  // Visitors see them, in Bangla too, priced "Ask us".
  const travel = (await request(app).get("/api/services/options?service=travel")).body.options;
  const sl = travel.find((o) => o.country === "Sri Lanka");
  assert.equal(sl.costFrom, null);
  assert.match(sl.bn.title, BANGLA);
});

test("places: countries with published options, counted by service", async () => {
  await ServiceOption.create([
    { ...knee },
    { ...knee, title: "Eye surgery in Kolkata", city: "Kolkata" },
    { ...knee, service: "travel", title: "Darjeeling trip", city: "Darjeeling" },
    { ...knee, service: "travel", title: "Bangkok", country: "Thailand" },
    { ...knee, service: "jobs", title: "Hidden", country: "Japan", status: "draft" },
    { ...knee, service: "jobs", title: "Online CV help", country: "" },
  ]);
  const res = await request(app).get("/api/services/options/places");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.places, [
    { country: "India", total: 3, services: { medical: 2, travel: 1 } },
    { country: "Thailand", total: 1, services: { travel: 1 } },
  ]);
});
