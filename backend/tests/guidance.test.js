// FAQs & guidance: the optional Bangla version and the starter FAQ set.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Guidance, addStarterFaqs, STARTER_FAQS, admin;
before(async () => {
  app = await startTestApp();
  ({ default: Guidance } = await import("../src/models/guidance.js"));
  ({ addStarterFaqs, STARTER_FAQS } = await import("../src/utils/guidanceSeed.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
});

const post = (body) => request(app).post("/api/admin/guidance").set("Authorization", admin.auth).send(body);
const put = (id, body) => request(app).put(`/api/admin/guidance/${id}`).set("Authorization", admin.auth).send(body);

test("an FAQ keeps its Bangla version, and the public page receives it", async () => {
  const created = await post({
    title: "How long does a reply take?",
    body: "The team replies within two working days.",
    category: "Enquiries",
    bn: { title: "উত্তর পেতে কত দিন লাগে?", body: "দল দুই কর্মদিবসের মধ্যে উত্তর দেয়।", category: "অনুসন্ধান" },
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));

  const res = await request(app).get("/api/guidance");
  assert.equal(res.status, 200);
  assert.equal(res.body.entries.length, 1);
  assert.equal(res.body.entries[0].bn.title, "উত্তর পেতে কত দিন লাগে?");
  assert.equal(res.body.entries[0].bn.category, "অনুসন্ধান");
});

test("changing one Bangla field keeps the other Bangla fields", async () => {
  const created = await post({
    title: "Can I pay by bKash?",
    body: "Yes, SSLCommerz offers bKash, Nagad, cards and banking.",
    bn: { title: "বিকাশে কি দেওয়া যায়?", body: "হ্যাঁ, SSLCommerz-এ বিকাশ আছে।" },
  });
  const id = created.body.entry._id;

  const updated = await put(id, { bn: { title: "বিকাশে কি টাকা দেওয়া যায়?" } });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  assert.equal(updated.body.entry.bn.title, "বিকাশে কি টাকা দেওয়া যায়?");
  assert.equal(updated.body.entry.bn.body, "হ্যাঁ, SSLCommerz-এ বিকাশ আছে।");
  assert.equal(updated.body.entry.title, "Can I pay by bKash?");
});

test("a Bangla text that is too long is refused", async () => {
  const res = await post({ title: "A question", body: "A long enough answer.", bn: { title: "ক".repeat(201) } });
  assert.equal(res.status, 400);
});

test("the starter FAQs are added once, with Bangla, and never overwrite an admin's edit", async () => {
  const first = await addStarterFaqs();
  assert.equal(first.added, STARTER_FAQS.length);
  assert.equal(await Guidance.countDocuments({ isPublished: true }), STARTER_FAQS.length);
  for (const faq of STARTER_FAQS) {
    assert.ok(faq.bn.title && faq.bn.body && faq.bn.category, `Bangla missing for "${faq.title}"`);
  }

  // An admin edits one answer; running the seed again changes nothing and adds nothing.
  const one = await Guidance.findOne({ title: STARTER_FAQS[0].title });
  one.body = "Edited by the admin.";
  await one.save();

  const second = await addStarterFaqs();
  assert.equal(second.added, 0);
  assert.equal(await Guidance.countDocuments(), STARTER_FAQS.length);
  assert.equal((await Guidance.findById(one._id)).body, "Edited by the admin.");
});
