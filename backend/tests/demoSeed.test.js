// Phase 4: the presentation demo on the live site (fictional listings, hidden until published,
// and demo students), and that removing it leaves everything else alone.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { DEMO_PEOPLE, addLiveDemo, liveDemoStatus, setLiveDemoPinned, setLiveDemoPublished, removeLiveDemo } from "../src/utils/demoSeed.js";

let app, Application, Opportunity, CommunityPost;
before(async () => {
  app = await startTestApp();
  ({ default: Application } = await import("../src/models/application.js"));
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: CommunityPost } = await import("../src/models/communityPost.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

test("the demo reads like real data but stays findable: demo-portal links, example.com emails, every application stage", async () => {
  await createUser({ role: "admin" });
  process.env.DEMO_SITE_URL = "https://demo-site.example/";
  try {
    await addLiveDemo({ password: "Demo-Globentra-2026" });
  } finally {
    delete process.env.DEMO_SITE_URL;
  }
  for (const o of await Opportunity.find().lean()) {
    assert.doesNotMatch(`${o.description} ${o.aboutOrganization}`, /fictional|demo/i); // reads like a real listing
    assert.match(o.officialLink, /^https:\/\/demo-site\.example\/apply\/[a-z]+$/);
    assert.equal(o.status, "draft");
  }
  assert.ok(await Application.exists({ link: "https://demo-site.example/apply/rheinwald" }));
  for (const person of Object.values(DEMO_PEOPLE)) assert.match(person.email, /@example\.com$/);
  const statuses = (await Application.find().lean()).map((x) => x.status);
  for (const st of ["planning", "preparing", "submitted", "interview", "offer"]) assert.ok(statuses.includes(st), st);
  await assert.rejects(addLiveDemo({ password: "short" }), /at least 8/);
});

test("the live-site demo: added hidden, published and hidden on request, removed without touching anything else", async () => {
  await createUser({ role: "admin" });
  const realStudent = await createUser();
  await Opportunity.create({ title: "A real scholarship", type: "scholarship", country: "Germany", description: "Real.", officialLink: "https://www.daad.de/", status: "published" });

  const added = await addLiveDemo({ password: "Demo-Globentra-2026" });
  assert.equal(added.opportunities, 6);
  assert.ok(added.students.every((e) => e.endsWith("@example.com")));
  assert.deepEqual(await liveDemoStatus(), { students: 4, published: 0, drafts: 6 });
  assert.equal((await request(app).get("/api/opportunities")).body.total, 1); // the public sees only the real one
  assert.equal(await CommunityPost.countDocuments(), 0); // nothing public in the community
  await assert.rejects(addLiveDemo({ password: "Demo-Globentra-2026" }), /already on this site/);

  // A demo student signs in and sees her tracked applications even while the listings are hidden.
  const login = await request(app).post("/api/auth/login").send({ email: "nusrat.jahan@example.com", password: "Demo-Globentra-2026" });
  assert.equal(login.status, 200);
  assert.equal((await request(app).get("/api/applications").set("Authorization", `Bearer ${login.body.token}`)).body.applications.length, 3);

  assert.equal(await setLiveDemoPublished(true), 6);
  assert.equal((await request(app).get("/api/opportunities")).body.total, 7);
  const fake = (await Opportunity.findOne({ officialLink: /\/apply\/rheinwald$/ }))._id;
  const tracked = await request(app).post("/api/applications").set("Authorization", realStudent.auth).send({ opportunityId: String(fake) });
  assert.equal(tracked.status, 201);
  await setLiveDemoPublished(false);
  assert.equal((await request(app).get("/api/opportunities")).body.total, 1);

  const removed = await removeLiveDemo();
  assert.deepEqual(removed, { students: 4, opportunities: 6 });
  assert.deepEqual(await liveDemoStatus(), { students: 0, published: 0, drafts: 0 });
  assert.equal(await Opportunity.countDocuments(), 1); // the real listing stays
  assert.ok(await Application.exists({ user: realStudent.user._id })); // the real student keeps their own tracker entry
  assert.equal(await Application.countDocuments({ user: { $ne: realStudent.user._id } }), 0);
});

test("listings from the first demo version (example.com links) are still found and removed", async () => {
  await Opportunity.create({ title: "Old demo listing", type: "scholarship", country: "Germany", description: "Fictional.", officialLink: "https://example.com/demo/rheinwald", status: "draft" });
  await Opportunity.create({ title: "A real one", type: "scholarship", country: "Germany", description: "Real.", officialLink: "https://example.com/apply", status: "published" });
  assert.deepEqual(await liveDemoStatus(), { students: 0, published: 0, drafts: 1 });
  assert.deepEqual(await removeLiveDemo(), { students: 0, opportunities: 1 });
  assert.equal(await Opportunity.countDocuments(), 1);
});

test("the staff team: one for every service, added once, two-step sign-in first, removed safely", async () => {
  const { DEMO_STAFF, DEMO_STAFF_TEAM, addDemoStaff, demoStaffStatus, removeDemoStaff } = await import("../src/utils/demoSeed.js");
  const { default: User } = await import("../src/models/user.js");
  const { SERVICE_KINDS } = await import("../src/models/serviceInterest.js");
  const password = "a-long-demo-password";
  assert.equal((await addDemoStaff({ password })).added.length, DEMO_STAFF_TEAM.length);
  const again = await addDemoStaff({ password }); // never twice
  assert.equal(again.added.length, 0);
  assert.equal(again.existing.length, DEMO_STAFF_TEAM.length);
  const staff = await User.findOne({ email: DEMO_STAFF.email });
  assert.equal(staff.role, "staff");
  assert.deepEqual([...staff.staffServices], ["medical", "travel"]);
  assert.equal(await demoStaffStatus(), DEMO_STAFF_TEAM.length);
  // Every service has someone.
  const covered = new Set(DEMO_STAFF_TEAM.flatMap((m) => m.staffServices));
  assert.deepEqual(SERVICE_KINDS.filter((s) => !covered.has(s)), []);

  // Signing in works, but the team area needs two-step sign-in first.
  const login = await request(app).post("/api/auth/login").send({ email: DEMO_STAFF.email, password });
  assert.equal(login.status, 200);
  const list = await request(app).get("/api/admin/service-waitlist").set("Authorization", `Bearer ${login.body.token}`);
  assert.equal(list.status, 403);
  assert.equal(list.body.code, "TWO_FACTOR_SETUP_REQUIRED");

  // A real account with the same kind of role is never removed: only the demo email.
  const real = await createUser({ twoFactor: true });
  await User.updateOne({ _id: real.user._id }, { $set: { role: "staff", staffServices: ["jobs"] } });
  assert.equal(await removeDemoStaff(), DEMO_STAFF_TEAM.length);
  assert.equal(await User.exists({ email: DEMO_STAFF.email }), null);
  assert.ok(await User.exists({ _id: real.user._id, role: "staff" }));
  assert.equal(await removeDemoStaff(), 0);
});

test("with SEED_INBOX, every account gets an alias of GLOBENTRA's own inbox, so no email reaches a stranger", async () => {
  const { seedEmail } = await import("../src/utils/demoSeed.js");
  const before = process.env.SEED_INBOX;
  try {
    process.env.SEED_INBOX = "Team.Mail@gmail.com";
    assert.equal(seedEmail("shirin.akter"), "team.mail+shirin.akter@gmail.com");
    process.env.SEED_INBOX = "not an address";
    assert.equal(seedEmail("shirin.akter"), "shirin.akter@example.com");
    delete process.env.SEED_INBOX;
    assert.equal(seedEmail("shirin.akter"), "shirin.akter@example.com");
  } finally {
    if (before === undefined) delete process.env.SEED_INBOX; else process.env.SEED_INBOX = before;
  }
});

test("only the portal listings are found: a real listing whose link ends in /apply/online is never touched", async () => {
  await Opportunity.create({ title: "Old portal listing", type: "scholarship", country: "Germany", description: "x", officialLink: "https://globentra.vercel.app/demo-apply/rheinwald", status: "draft" });
  await Opportunity.create({ title: "New portal listing", type: "scholarship", country: "Japan", description: "x", officialLink: "https://globentra.vercel.app/apply/kitamura", status: "draft" });
  await Opportunity.create({ title: "Real listing", type: "scholarship", country: "UK", description: "x", officialLink: "https://www.university.ac.uk/apply/online", status: "published" });
  const status = await liveDemoStatus();
  assert.equal(status.drafts, 2);
  assert.equal(status.published, 0);
  await removeLiveDemo();
  assert.deepEqual((await Opportunity.find().lean()).map((o) => o.title), ["Real listing"]);
});

test("--add-students: only the students, linked to the listings already there, which stay exactly as they were", async () => {
  const { addLiveStudents } = await import("../src/utils/demoSeed.js");
  const password = "a-long-demo-password";
  await assert.rejects(addLiveStudents({ password }), /missing/); // no listings yet
  await addLiveDemo({ password });
  await setLiveDemoPublished(true);
  const { removeUserAndData } = await import("../src/utils/accountDeletion.js");
  const { default: User } = await import("../src/models/user.js");
  for (const u of await User.find({ email: { $in: Object.values(DEMO_PEOPLE).map((p) => p.email) } })) await removeUserAndData(u._id);
  const before = JSON.stringify(await Opportunity.find().sort({ _id: 1 }).lean());

  const result = await addLiveStudents({ password });
  assert.equal(result.students.length, 4);
  assert.equal(result.applications, 6);
  assert.equal(JSON.stringify(await Opportunity.find().sort({ _id: 1 }).lean()), before); // listings untouched
  assert.equal((await liveDemoStatus()).published, 6);
  await assert.rejects(addLiveStudents({ password }), /already/);
});

test("pinned listings always come first on the Opportunities page, in both orders; --pin touches only the 6 listings", async () => {
  await createUser({ role: "admin" });
  await addLiveDemo({ password: "Demo-Globentra-2026" });
  await setLiveDemoPublished(true);
  const soon = new Date(Date.now() + 3 * 864e5);
  const real = await Opportunity.create({ title: "A real scholarship, newest", type: "scholarship", country: "Germany", description: "Real.", officialLink: "https://www.daad.de/", deadline: soon, status: "published" });

  // The seeded listings are pinned already: all 6 come before the newer real one.
  for (const sort of ["", "?sort=deadline"]) {
    const list = (await request(app).get(`/api/opportunities${sort}`)).body.opportunities;
    assert.equal(list.length, 7);
    assert.ok(list.slice(0, 6).every((o) => o.pinned === true), sort || "newest");
    assert.equal(String(list[6]._id), String(real._id));
  }

  assert.equal(await setLiveDemoPinned(false), 6);
  assert.equal(String((await request(app).get("/api/opportunities")).body.opportunities[0]._id), String(real._id));
  assert.equal(await setLiveDemoPinned(true), 6);
  assert.equal((await Opportunity.findById(real._id)).pinned, false); // the real listing is never pinned by the command
  assert.equal(String((await request(app).get("/api/opportunities")).body.opportunities[6]._id), String(real._id));
});
