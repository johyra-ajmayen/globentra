// Feature 1: the study profile and "recommended for you" (dashboard, page and AI guide).
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Opportunity, SavedOpportunity, Application, User;
const DAY = 24 * 60 * 60 * 1000;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: SavedOpportunity } = await import("../src/models/savedOpportunity.js"));
  ({ default: Application } = await import("../src/models/application.js"));
  ({ default: User } = await import("../src/models/user.js"));
});
after(stopTestApp);
let student;
beforeEach(async () => {
  await clearDatabase();
  student = await createUser();
});
afterEach(() => { delete process.env.AI_PROVIDER; });

const PROFILE = { degree: "master", fields: ["Computer Science"], countries: ["Germany"], ieltsScore: 6.5, funding: "fully-funded" };
const make = (title, overrides = {}) => Opportunity.create({
  title, type: "scholarship", country: "Germany", status: "published", fundingType: "fully-funded",
  degreeLevels: ["master"], subjects: ["Computer Science"], description: "A long enough description for testing.",
  organization: "DAAD", officialLink: "https://example.com", deadline: new Date(Date.now() + 30 * DAY), ...overrides,
});
const saveProfile = (body, who = student) => request(app).put("/api/account/study-profile").set("Authorization", who.auth).send(body);
const recommendations = (who = student) => request(app).get("/api/account/recommendations?limit=10").set("Authorization", who.auth);
const titles = (res) => res.body.recommendations.map((r) => r.title);

test("the study profile is saved, cleaned and validated; it needs a login", async () => {
  const empty = await request(app).get("/api/account/study-profile").set("Authorization", student.auth);
  assert.equal(empty.body.complete, false);
  assert.equal((await request(app).get("/api/account/study-profile")).status, 401);

  const res = await saveProfile({ ...PROFILE, fields: [" Computer Science ", "computer science", "Data Science"] });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.deepEqual(res.body.profile.fields, ["Computer Science", "Data Science"]); // trimmed, no duplicates
  assert.equal(res.body.complete, true);

  assert.equal((await saveProfile({ ...PROFILE, ieltsScore: 6.3 })).status, 400); // whole or half scores
  assert.equal((await saveProfile({ ...PROFILE, ieltsScore: 10 })).status, 400);
  assert.equal((await saveProfile({ ...PROFILE, degree: "wizard" })).status, 400);
  assert.equal((await saveProfile({ ...PROFILE, fields: ["a", "b", "c", "d", "e", "f"].map((x) => `${x}${x}`) })).status, 400);
  assert.equal((await saveProfile({ ...PROFILE, role: "admin" })).status, 400); // unknown fields refused
  assert.equal((await User.findById(student.user._id).lean()).role, "applicant");

  const exported = await request(app).get("/api/account/export").set("Authorization", student.auth);
  assert.equal(JSON.stringify(exported.body).includes("Data Science"), true); // part of "download my data"
});

test("recommendations fit the profile, best first, with reasons, and leave out what does not fit", async () => {
  await saveProfile(PROFILE);
  const best = await make("Perfect Match"); // field + degree + country + funding
  await make("Germany Business Master", { subjects: ["Business"], fundingType: "partially-funded" }); // degree + country only
  await make("CS in Japan", { country: "Japan", fundingType: "partially-funded" }); // field + degree only
  await make("PhD only", { degreeLevels: ["phd"] }); // other degree level
  await make("Needs IELTS 7.5", { ieltsMin: 7.5 }); // above the student's score
  await make("Not for Bangladesh", { bangladeshEligibility: { status: "not-eligible" } });
  await make("Closed", { deadline: new Date(Date.now() - DAY) });
  await make("Draft", { status: "draft" });
  await make("Unrelated", { country: "Japan", subjects: ["Music"], degreeLevels: [] }); // nothing matches
  const saved = await make("Already saved");
  await SavedOpportunity.create({ user: student.user._id, opportunity: saved._id });

  const res = await recommendations();
  assert.equal(res.status, 200);
  assert.equal(res.body.profileSet, true);
  assert.deepEqual(titles(res), ["Perfect Match", "CS in Japan", "Germany Business Master"]);
  const top = res.body.recommendations[0];
  assert.equal(String(top._id), String(best._id));
  assert.deepEqual(top.reasons.map((r) => r.key), ["field", "degree", "country", "funding"]);
});

test("no profile: nothing to recommend, and the page can say why", async () => {
  await make("Perfect Match");
  const res = await recommendations();
  assert.deepEqual(res.body, { profileSet: false, recommendations: [] });
});

test("the demo guide answers 'what do you recommend for me?' from the study profile", async () => {
  await make("Perfect Match");
  const ask = (content) => request(app).post("/api/assistant/chat").set("Authorization", student.auth).send({ messages: [{ role: "user", content }] });

  const noProfile = await ask("What do you recommend for me?");
  assert.match(noProfile.body.reply, /study profile/);
  assert.equal(noProfile.body.links[0].to, "/settings#study-profile");

  await saveProfile(PROFILE);
  const withProfile = await ask("Which scholarships suit me?");
  assert.match(withProfile.body.reply, /Perfect Match/);
  assert.ok(withProfile.body.links.some((l) => l.to === "/recommendations"));
});

test("Claude receives the study profile as context, after the question", async () => {
  const { anthropicApi } = await import("../src/utils/claudeAssistant.js");
  const real = anthropicApi.create;
  const calls = [];
  anthropicApi.create = async (params) => { calls.push(structuredClone(params)); return { stop_reason: "end_turn", content: [{ type: "text", text: "Here are ideas." }] }; };
  process.env.AI_PROVIDER = "claude";
  process.env.ANTHROPIC_API_KEY = "sk-ant-test";
  try {
    await saveProfile(PROFILE);
    const res = await request(app).post("/api/assistant/chat").set("Authorization", student.auth).send({ messages: [{ role: "user", content: "Any ideas?" }] });
    assert.equal(res.status, 200);
    const last = calls[0].messages.at(-1);
    assert.equal(last.role, "system");
    assert.match(last.content, /target degree: master; fields: Computer Science; preferred countries: Germany; IELTS \(or equivalent\): 6.5; funding wanted: fully-funded/);
    assert.equal(calls[0].messages.at(-2).role, "user");
  } finally {
    anthropicApi.create = real;
    delete process.env.ANTHROPIC_API_KEY;
  }
});
