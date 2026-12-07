// Phase 1, task 6: the longer study profile (level, CGPA, English test, budget) and how
// recommendations use it to leave out what the student clearly cannot meet, with reasons.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { matchListing, profileStatus, describeProfile } from "../src/utils/recommendations.js";
import { toBdt, bdtRates } from "../src/utils/currency.js";

let app, Opportunity, User;
const DAY = 24 * 60 * 60 * 1000;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: User } = await import("../src/models/user.js"));
});
after(stopTestApp);
let student;
beforeEach(async () => {
  await clearDatabase();
  student = await createUser();
});
afterEach(() => { delete process.env.BDT_RATES; });

const FULL = {
  currentLevel: "bachelor-done", backgroundSubject: "Electrical Engineering", degree: "master",
  fields: ["Computer Science"], countries: ["Germany"], cgpa: 3.4, cgpaScale: 4,
  englishTest: "ielts", englishScore: 6.5, budgetBdt: 2000000, funding: "",
};
const saveProfile = (body) => request(app).put("/api/account/study-profile").set("Authorization", student.auth).send(body);
const listing = (overrides = {}) => ({
  title: "MSc Computer Science", country: "Germany", fundingType: "self-funded", degreeLevels: ["master"],
  subjects: ["Computer Science"], ...overrides,
});

test("the new profile fields are saved and checked", async () => {
  const res = await saveProfile(FULL);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.profile.cgpa, 3.4);
  assert.equal(res.body.profile.englishTest, "ielts");
  assert.equal(res.body.profile.englishScore, 6.5);
  assert.equal(res.body.profile.budgetBdt, 2000000);
  assert.deepEqual(res.body.status, { done: true, missing: [] });
  const saved = (await User.findById(student.user._id).lean()).studyProfile;
  assert.equal(saved.ieltsScore, 6.5); // kept in step for older code
  assert.ok(saved.onboardedAt, "saving the profile also finishes the sign-up step");

  const bad = async (changes) => assert.equal((await saveProfile({ ...FULL, ...changes })).status, 400, JSON.stringify(changes));
  await bad({ cgpa: 4.5 });                              // above the 4.0 scale
  await bad({ cgpaScale: 7 });
  await bad({ currentLevel: "astronaut" });
  await bad({ englishTest: "toefl", englishScore: 6.5 }); // TOEFL scores are whole numbers
  await bad({ englishTest: "toefl", englishScore: 121 });
  await bad({ englishTest: "duolingo", englishScore: 5 });
  await bad({ englishTest: "", englishScore: 100 });      // a score needs a test
  await bad({ budgetBdt: -1 });

  // An MOI letter has no score: any score sent with it is dropped.
  const moi = await saveProfile({ ...FULL, englishTest: "moi", englishScore: null });
  assert.equal(moi.body.profile.englishScore, null);
  assert.equal(moi.body.status.done, true);
});

test("an older client that only sends an IELTS score still works", async () => {
  const res = await saveProfile({ degree: "master", fields: ["Computer Science"], ieltsScore: 7 });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.profile.englishTest, "ielts");
  assert.equal(res.body.profile.englishScore, 7);
});

test("the profile step after sign-up can be skipped, once, and needs a login", async () => {
  assert.equal((await request(app).post("/api/account/study-profile/skip")).status, 401);
  const before = await request(app).get("/api/account/study-profile").set("Authorization", student.auth);
  assert.equal(before.body.profile.onboardedAt, null);
  assert.deepEqual(before.body.status.missing, ["currentLevel", "degree", "fields", "backgroundSubject", "cgpa", "english", "budget"]);

  const skip = await request(app).post("/api/account/study-profile/skip").set("Authorization", student.auth);
  assert.equal(skip.status, 200);
  const first = skip.body.profile.onboardedAt;
  assert.ok(first);
  assert.equal(skip.body.status.done, false); // skipping does not fill anything in
  const again = await request(app).post("/api/account/study-profile/skip").set("Authorization", student.auth);
  assert.equal(again.body.profile.onboardedAt, first); // the first time is kept
});

test("profile status: what is still missing", () => {
  assert.deepEqual(profileStatus({ ...FULL }).missing, []);
  assert.deepEqual(profileStatus({ ...FULL, englishScore: null }).missing, ["english"]); // IELTS needs a score
  assert.deepEqual(profileStatus({ ...FULL, englishTest: "none", englishScore: null }).missing, []);
  assert.deepEqual(profileStatus({ ...FULL, budgetBdt: null }).missing, ["budget"]);
  assert.deepEqual(profileStatus({ ...FULL, budgetBdt: null, funding: "fully-funded" }).missing, []);
});

test("listings the student clearly cannot meet are left out; the rest explain why they fit", () => {
  // Fits: English, CGPA and budget all explained.
  const fits = matchListing(listing({ ieltsMin: 6, cgpaMin: 3, costCurrency: "EUR", tuitionPerYear: 0, livingCostPerYear: 11904 }), FULL);
  assert.ok(fits);
  const byKey = Object.fromEntries(fits.map((r) => [r.key, r]));
  assert.deepEqual(byKey.english.values, { test: "ielts", score: "6.5", min: "6" });
  assert.deepEqual(byKey.cgpa.values, { cgpa: "3.4", min: "3" });
  assert.equal(byKey.budget.values.cost, 11904 * 140);
  assert.equal(fits[0].key, "field");

  // Left out.
  assert.equal(matchListing(listing({ ieltsMin: 7 }), FULL), null);
  assert.equal(matchListing(listing({ cgpaMin: 3.5 }), FULL), null);
  assert.equal(matchListing(listing({ costCurrency: "GBP", tuitionPerYear: 30000 }), FULL), null); // ~4.9m taka > 1.5x 2m
  assert.equal(matchListing(listing({ degreeLevels: ["phd"] }), FULL), null);

  // Unknown or not comparable is never a reason to leave out.
  assert.ok(matchListing(listing({ toeflMin: 100 }), FULL));                 // another test
  assert.ok(matchListing(listing({ cgpaMin: 8, cgpaScale: 10 }), FULL));     // another grading scale
  assert.ok(matchListing(listing({ costCurrency: "XYZ", tuitionPerYear: 1e9 }), FULL)); // unknown currency
  assert.ok(matchListing(listing({ fundingType: "fully-funded", costCurrency: "GBP", tuitionPerYear: 30000 }), FULL));

  // A bit above the budget (under 1.5x) stays in, but without the "fits your budget" reason.
  const slightlyOver = matchListing(listing({ costCurrency: "BDT", tuitionPerYear: 2500000 }), FULL);
  assert.ok(slightlyOver);
  assert.equal(slightlyOver.some((r) => r.key === "budget"), false);

  // TOEFL scores compare with the TOEFL minimum.
  const toefl = { ...FULL, englishTest: "toefl", englishScore: 90 };
  assert.equal(matchListing(listing({ toeflMin: 95 }), toefl), null);
  assert.equal(matchListing(listing({ toeflMin: 80 }), toefl).find((r) => r.key === "english").values.min, "80");
});

test("the background subject matches when no target field does", () => {
  const reasons = matchListing(listing({ title: "MEng Power Systems", subjects: ["Electrical Engineering"], country: "Japan" }), { ...FULL, degree: "", countries: [] });
  assert.deepEqual(reasons.map((r) => r.key), ["background"]);
});

test("the recommendations page uses the new rules end to end", async () => {
  await saveProfile(FULL);
  const make = (title, extra) => Opportunity.create({
    type: "scholarship", status: "published", description: "A long enough description for testing.",
    organization: "Uni", officialLink: `https://example.com/${encodeURIComponent(title)}`,
    deadline: new Date(Date.now() + 30 * DAY), ...listing({ title, ...extra }),
  });
  await make("Fits", { cgpaMin: 3 });
  await make("CGPA too low", { cgpaMin: 3.7 });
  await make("Too expensive", { costCurrency: "USD", tuitionPerYear: 40000 });
  const res = await request(app).get("/api/account/recommendations?limit=10").set("Authorization", student.auth);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.recommendations.map((r) => r.title), ["Fits"]);
  assert.ok(res.body.recommendations[0].reasons.some((r) => r.key === "cgpa"));
});

test("rough taka conversion, with an override from the settings", () => {
  assert.equal(toBdt(1000, "usd"), 123000);
  assert.equal(toBdt(1000, "XYZ"), null);
  assert.equal(toBdt(null, "USD"), null);
  process.env.BDT_RATES = "EUR=150, GBP=abc, bad, usd=1";
  const rates = bdtRates();
  assert.equal(rates.EUR, 150);
  assert.equal(rates.GBP, 163); // a broken value is ignored
  assert.equal(rates.USD, 123); // codes must be upper case
});

test("the AI guide's profile line includes the new parts", () => {
  assert.equal(
    describeProfile(FULL),
    "current level: bachelor-done; background subject: Electrical Engineering; target degree: master; fields: Computer Science; preferred countries: Germany; CGPA: 3.4 out of 4; English: IELTS 6.5; budget: about 2000000 BDT a year",
  );
});
