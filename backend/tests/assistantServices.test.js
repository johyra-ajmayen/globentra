// The AI guide beyond study abroad: the five services (honest answers with only the options the
// team published), a medical emergency (999 first), the person's own enquiries (theirs only),
// and the live guide's two new read-only tools.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, ServiceOption, ServiceInterest, runTool, newSeen, GUIDE_INSTRUCTIONS, user;
before(async () => {
  app = await startTestApp();
  ({ default: ServiceOption } = await import("../src/models/serviceOption.js"));
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
  ({ runTool, newSeen, GUIDE_INSTRUCTIONS } = await import("../src/utils/aiGuideCore.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  user = await createUser();
});

const ask = (content, who = user, language) =>
  request(app).post("/api/assistant/chat").set("Authorization", who.auth)
    .send({ messages: [{ role: "user", content }], ...(language ? { language } : {}) });

test("a medical question: what the team can do, the published options with estimates, how to ask; no diagnosis", async () => {
  await ServiceOption.create({ service: "medical", title: "Knee replacement in Chennai", country: "India", summary: "Hospital options and appointments.", costFrom: 450000, costTo: 600000 });
  await ServiceOption.create({ service: "medical", title: "Hidden draft option", summary: "Not published yet.", status: "draft" });
  const res = await ask("My father needs knee surgery, which hospital is best?");
  assert.equal(res.status, 200);
  assert.match(res.body.reply, /can't diagnose/);
  assert.match(res.body.reply, /Knee replacement in Chennai \(estimated ৳4,50,000–৳6,00,000\)/);
  assert.doesNotMatch(res.body.reply, /Hidden draft option/);
  assert.match(res.body.reply, /reference number/);
  assert.deepEqual(res.body.links.map((l) => l.to), ["/services/medical", "/enquiries"]);
});

test("an emergency is sent to 999 first, in Bangla too", async () => {
  const res = await ask("My mother has chest pain right now, what should I do?");
  assert.match(res.body.reply, /^If this is an emergency.*call 999/);
  const bn = await ask("বাবার বুকে ব্যথা হচ্ছে, কী করব?", user, "bn");
  assert.match(bn.body.reply, /৯৯৯/);
});

test("jobs: a warning about paying agents; academic and travel and relocation each get their own answer", async () => {
  const jobs = await ask("An agent wants 3 lakh for a job in Dubai, is it safe?");
  assert.match(jobs.body.reply, /never pay an agent/);
  assert.equal(jobs.body.links[0].to, "/services/jobs");
  assert.equal((await ask("I want a postdoc or lecturer position in Germany")).body.links[0].to, "/services/academic");
  assert.equal((await ask("Can you plan a family holiday to Malaysia?")).body.links[0].to, "/services/travel");
  const relocation = await ask("We want to relocate to Canada with my spouse and children");
  assert.equal(relocation.body.links[0].to, "/services/relocation");
  assert.match(relocation.body.reply, /not legal advice/);
  // Study questions still go to the study answers.
  assert.doesNotMatch((await ask("How do I start my statement of purpose?")).body.reply, /Ask for free help/);
});

test("my enquiries: only mine, with their status; in Bangla", async () => {
  const other = await createUser();
  await ServiceInterest.create({ reference: "TRV-1001", number: 1001, service: "travel", name: "Me", email: user.user.email, user: user.user._id, status: "waiting-customer" });
  await ServiceInterest.create({ reference: "MED-1002", number: 1002, service: "medical", name: "Someone", email: "x@test.local", user: other.user._id });
  const res = await ask("What's happening with my enquiry?");
  assert.match(res.body.reply, /TRV-1001 Travel and tourism: waiting for your reply/);
  assert.doesNotMatch(res.body.reply, /MED-1002/);
  assert.deepEqual(res.body.links.map((l) => l.to), ["/enquiries", "/enquiries/TRV-1001"]);
  const bn = await ask("আমার অনুরোধের কী অবস্থা?", user, "bn");
  assert.match(bn.body.reply, /আপনার উত্তরের অপেক্ষায়/);
});

test("the live guide: covers all six services, and its new tools read only published options and the person's own enquiries", async () => {
  for (const words of ["medical treatment abroad", "travel and tourism", "overseas jobs", "academic careers", "relocation with family", "call 999", "dalal"]) {
    assert.ok(GUIDE_INSTRUCTIONS.includes(words), words);
  }
  await ServiceOption.create({ service: "jobs", title: "Japan: Specified Skilled Worker jobs", country: "Japan", summary: "Skills test and Japanese language help.", costFrom: 80000 });
  await ServiceOption.create({ service: "jobs", title: "Draft only", summary: "Hidden.", status: "draft" });
  const seen = newSeen();
  const [text, isError] = await runTool("search_service_options", { service: "jobs" }, seen);
  assert.equal(isError, false);
  const result = JSON.parse(text);
  assert.deepEqual(result.options.map((o) => o.title), ["Japan: Specified Skilled Worker jobs"]);
  assert.equal(result.options[0].estimated_cost_bdt, "from 80000");
  assert.equal((await runTool("search_service_options", { service: "pets" }, newSeen()))[1], true); // not a service

  const other = await createUser();
  await ServiceInterest.create({ reference: "JOB-1003", number: 1003, service: "jobs", name: "Me", email: user.user.email, user: user.user._id, notes: [{ body: "INTERNAL ONLY" }] });
  await ServiceInterest.create({ reference: "MED-1004", number: 1004, service: "medical", name: "Other", email: "o@test.local", user: other.user._id });
  const [mine] = await runTool("get_my_enquiries", {}, newSeen(), { userId: user.user._id });
  assert.deepEqual(JSON.parse(mine).enquiries.map((e) => e.reference), ["JOB-1003"]);
  assert.doesNotMatch(mine, /INTERNAL ONLY/);
  assert.equal((await runTool("get_my_enquiries", {}, newSeen(), {}))[1], true); // signed out
  assert.equal((await runTool("get_my_enquiries", { userId: String(other.user._id) }, newSeen(), { userId: user.user._id }))[1], true); // no arguments allowed
});
