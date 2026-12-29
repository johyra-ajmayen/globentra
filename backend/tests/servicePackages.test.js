// Service packages: a fixed price for a bundle of GLOBENTRA's help. Visitors see the published
// ones; admins manage them; choosing one on the request form puts it on the enquiry as a quote,
// which the customer accepts (an order for exactly that price) before paying.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, ServicePackage, ServiceInterest, Order, AuditLog, seed;
let admin, amina;

before(async () => {
  app = await startTestApp();
  ({ default: ServicePackage } = await import("../src/models/servicePackage.js"));
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
  ({ default: Order } = await import("../src/models/order.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  seed = await import("../src/utils/servicePackagesSeed.js");
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
  amina = await createUser();
});

const trip = {
  service: "travel", title: "Complete trip planner", price: 3000,
  summary: "A day-by-day plan, flight and hotel options and a visa document check.",
  parts: [{ name: "Day-by-day itinerary", price: 1200 }, { name: "Flight and hotel options", price: 1000 }, { name: "Visa document check", price: 1200 }],
  excludes: ["Visa fees, flights and hotels"],
  bn: { title: "সম্পূর্ণ ভ্রমণ পরিকল্পনা", parts: ["দিনভিত্তিক ভ্রমণসূচি", "বিমান ও হোটেলের বিকল্প", "ভিসার কাগজপত্র যাচাই"], excludes: ["ভিসা ফি, বিমান ভাড়া ও হোটেল"] },
};
const asAdmin = (req) => req.set("Authorization", admin.auth);
const ask = (body = {}, auth = amina.auth) => request(app).post("/api/services/interest").set("Authorization", auth)
  .send({ language: "en", name: "Amina Rahman", email: amina.user.email, service: "travel", message: "A family trip to Malaysia in March", ...body });

test("visitors see published packages with the one-by-one total, never drafts or admin fields", async () => {
  await ServicePackage.create(trip);
  await ServicePackage.create({ ...trip, title: "Hidden plan", status: "draft" });
  await ServicePackage.create({ ...trip, service: "jobs", title: "Safe job application pack", parts: [{ name: "CV", price: null }] });

  const travel = await request(app).get("/api/services/packages?service=travel");
  assert.equal(travel.status, 200);
  assert.deepEqual(travel.body.packages.map((p) => p.title), ["Complete trip planner"]);
  assert.equal(travel.body.packages[0].separateTotal, 3400);
  assert.equal(travel.body.packages[0].status, undefined);
  assert.equal(travel.body.packages[0].createdBy, undefined);

  const all = await request(app).get("/api/services/packages");
  assert.equal(all.body.packages.length, 2);
  assert.equal(all.body.packages.find((p) => p.service === "jobs").separateTotal, null); // a part without a price: no total
  assert.equal((await request(app).get("/api/services/packages?service=space")).status, 400);
});

test("admins add, edit and delete packages; bad input is refused; changes are logged; others can't", async () => {
  let res = await asAdmin(request(app).post("/api/admin/service-packages")).send(trip);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const id = res.body.package._id;

  assert.equal((await asAdmin(request(app).post("/api/admin/service-packages")).send({ ...trip, price: -5 })).status, 400);
  assert.equal((await asAdmin(request(app).post("/api/admin/service-packages")).send({ ...trip, parts: [] })).status, 400);
  assert.equal((await asAdmin(request(app).post("/api/admin/service-packages")).send({ ...trip, service: "space" })).status, 400);

  res = await asAdmin(request(app).patch(`/api/admin/service-packages/${id}`)).send({ price: 2800, status: "draft" });
  assert.equal(res.status, 200);
  assert.equal(res.body.package.price, 2800);
  assert.equal(res.body.package.title, trip.title); // fields not sent stay as they were
  const log = await AuditLog.findOne({ action: "service-package.updated" });
  assert.match(log.summary, /৳3000 → ৳2800/);

  assert.equal((await request(app).get("/api/admin/service-packages").set("Authorization", amina.auth)).status, 403);
  assert.equal((await request(app).post("/api/admin/service-packages").set("Authorization", amina.auth).send(trip)).status, 403);
  assert.equal((await request(app).get("/api/admin/service-packages")).status, 401);

  assert.equal((await asAdmin(request(app).delete(`/api/admin/service-packages/${id}`))).status, 200);
  assert.equal(await ServicePackage.countDocuments(), 0);
  assert.equal((await asAdmin(request(app).delete(`/api/admin/service-packages/${id}`))).status, 404);
});

test("choosing a package puts its fixed price on the enquiry as a quote; accepting makes an order for exactly that", async () => {
  const pkg = await ServicePackage.create(trip);
  const res = await ask({ package: String(pkg._id) });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.packaged, true);

  const mine = (await request(app).get(`/api/services/enquiries/${res.body.reference}`).set("Authorization", amina.auth)).body.enquiry;
  assert.equal(mine.status, "awaiting-decision");
  assert.equal(mine.option, "Complete trip planner");
  assert.equal(mine.quote.kind, "quote");
  assert.equal(mine.quote.amount, 3000);
  assert.deepEqual(mine.quote.includes, ["Day-by-day itinerary", "Flight and hotel options", "Visa document check"]);
  assert.deepEqual(mine.quote.excludes, ["Visa fees, flights and hotels"]);
  assert.match(mine.quote.note, /Nothing is charged until you accept/);
  const days = (new Date(mine.quote.validUntil) - Date.now()) / 86400000;
  assert.ok(days > 13 && days < 15.1, `valid about 14 days, got ${days}`);
  // The journey: the price is here, the decision is next; a person still replies.
  assert.deepEqual(mine.journey.steps.map((s) => s.state), ["done", "upcoming", "done", "current", "upcoming", "upcoming"]);
  assert.ok(mine.journey.steps[1].expected);
  assert.equal((await ServiceInterest.findOne()).firstReplyAt, null);

  // The admin edits the package later: the enquiry keeps its own copy.
  await ServicePackage.updateOne({ _id: pkg._id }, { price: 9999 });
  const decided = await request(app).post(`/api/services/enquiries/${res.body.reference}/quote`).set("Authorization", amina.auth).send({ decision: "accept" });
  assert.equal(decided.status, 200, JSON.stringify(decided.body));
  const order = await Order.findOne({ user: amina.user._id });
  assert.equal(order.amount, 3000);
  assert.equal(order.currency, "BDT");
});

test("in Bangla the quote uses the package's Bangla text", async () => {
  const pkg = await ServicePackage.create(trip);
  const res = await ask({ package: String(pkg._id), language: "bn" });
  const entry = await ServiceInterest.findOne({ reference: res.body.reference });
  assert.equal(entry.quote.title, "সম্পূর্ণ ভ্রমণ পরিকল্পনা");
  assert.equal(entry.quote.includes[0], "দিনভিত্তিক ভ্রমণসূচি");
  assert.equal(entry.quote.excludes[0], "ভিসা ফি, বিমান ভাড়া ও হোটেল");
  assert.match(entry.quote.note, /প্যাকেজ/);
});

test("a hidden package, another service's package or a made-up id is refused and nothing is saved", async () => {
  const draft = await ServicePackage.create({ ...trip, status: "draft" });
  const jobs = await ServicePackage.create({ ...trip, service: "jobs" });
  for (const id of [draft._id, jobs._id, "aaaaaaaaaaaaaaaaaaaaaaaa"]) {
    const res = await ask({ package: String(id) });
    assert.equal(res.status, 400, String(id));
    assert.match(res.body.message, /no longer available/);
  }
  assert.equal((await ask({ package: "not-an-id" })).status, 400);
  assert.equal(await ServiceInterest.countDocuments(), 0);
});

test("an estimate the team already sent is not replaced by a package chosen later", async () => {
  await ask();
  const entry = await ServiceInterest.findOne();
  entry.quote = { title: "Custom plan", amount: 8000, kind: "estimate", status: "proposed", sentAt: new Date() };
  entry.markModified("quote");
  await entry.save();
  const pkg = await ServicePackage.create(trip);
  const res = await ask({ package: String(pkg._id), message: "Or maybe your trip package?" });
  assert.equal(res.status, 201);
  assert.equal(res.body.packaged, false);
  assert.equal((await ServiceInterest.findOne()).quote.amount, 8000);
});

test("the starting packages: every service, honest totals, added once, removed without touching admins' own", async () => {
  for (const p of seed.STARTER_PACKAGES) {
    const total = p.parts.reduce((s, x) => s + x.price, 0);
    assert.ok(total > p.price, `${p.title}: the one-by-one total is higher than the package price`);
    assert.equal(p.bn.parts.length, p.parts.length, `${p.title}: Bangla parts`);
    assert.equal(p.bn.excludes.length, p.excludes.length, `${p.title}: Bangla exclusions`);
    assert.ok(p.excludes.length > 0, `${p.title}: says what is not included`);
    assert.equal(p.bn.requirements?.length || 0, p.requirements?.length || 0, `${p.title}: Bangla documents to upload`);
  }
  const count = seed.STARTER_PACKAGES.length;
  assert.deepEqual([...new Set(seed.STARTER_PACKAGES.map((p) => p.service))].sort(), ["academic", "jobs", "medical", "relocation", "study", "travel"]);

  await ServicePackage.create({ ...trip, title: "Our own weekend plan" });
  assert.deepEqual(await seed.addStarterPackages(), { added: count, skipped: 0 });
  assert.deepEqual(await seed.addStarterPackages(), { added: 0, skipped: count });
  assert.equal(await ServicePackage.countDocuments(), count + 1);
  assert.deepEqual(await seed.removeStarterPackages(), { removed: count });
  assert.deepEqual((await ServicePackage.find()).map((p) => p.title), ["Our own weekend plan"]);
});
