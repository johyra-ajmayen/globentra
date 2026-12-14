// Module 33: the real AI guide (Claude). Claude itself is FAKED here (no network, no cost): each
// test scripts Claude's replies, and the REAL tools run against the test database, so the tests
// check what Claude would be given, and what the student gets back.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Opportunity, Guidance, anthropicApi, validateEnv, realCreate;
let user, calls, script;
const DAY = 24 * 60 * 60 * 1000;

before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: Guidance } = await import("../src/models/guidance.js"));
  ({ anthropicApi } = await import("../src/utils/claudeAssistant.js"));
  ({ validateEnv } = await import("../src/config/env.js"));
  realCreate = anthropicApi.create;
});
after(async () => {
  anthropicApi.create = realCreate;
  await stopTestApp();
});
beforeEach(async () => {
  await clearDatabase();
  user = await createUser();
  process.env.AI_PROVIDER = "claude";
  process.env.ANTHROPIC_API_KEY = "sk-ant-test-secret";
  calls = [];
  script = [];
  // The fake Claude: records each request (a deep copy) and answers with the next scripted reply.
  anthropicApi.create = async (params) => {
    calls.push(structuredClone(params));
    const next = script.shift();
    if (!next) throw new Error("no scripted reply left");
    if (next instanceof Error) throw next;
    return next;
  };
});
afterEach(() => {
  delete process.env.AI_PROVIDER;
  delete process.env.ANTHROPIC_API_KEY;
});

const makeOpportunity = (title, overrides = {}) =>
  Opportunity.create({
    title, type: "scholarship", country: "Germany", status: "published", fundingType: "fully-funded",
    degreeLevels: ["master"], description: "A long enough description for testing.",
    officialLink: "https://example.com", deadline: new Date(Date.now() + 30 * DAY), ...overrides,
  });
const ask = (content, history = []) =>
  request(app).post("/api/assistant/chat").set("Authorization", user.auth)
    .send({ messages: [...history, { role: "user", content }] });
const toolCall = (name, input, id = "tu_1") => ({
  stop_reason: "tool_use",
  content: [{ type: "thinking", thinking: "", signature: "sig" }, { type: "tool_use", id, name, input }],
});
const answer = (text, stop_reason = "end_turn") => ({ stop_reason, content: [{ type: "text", text }] });
const toolResultsOf = (call) => call.messages.at(-1).content;

test("Claude looks up REAL published listings, and the answer links to the ones it names", async () => {
  const daad = await makeOpportunity("DAAD Development-Related Postgraduate Courses");
  await makeOpportunity("Secret Draft Scholarship", { status: "draft" });
  await makeOpportunity("Expired Germany Scholarship", { deadline: new Date(Date.now() - 10 * DAY) });
  await makeOpportunity("Japan MEXT Scholarship", { country: "Japan" });
  const lookUp = toolCall("search_opportunities", { country: "germany", funding: "fully-funded", degree_level: "master" });
  script = [
    lookUp,
    answer("GLOBENTRA lists the DAAD Development-Related Postgraduate Courses. Confirm the details on the official page."),
  ];
  const res = await ask("Fully funded master's in Germany?");
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.mode, "claude");
  assert.equal(res.body.fallback, undefined);
  assert.match(res.body.reply, /DAAD Development-Related/);
  assert.deepEqual(res.body.links, [{ label: "DAAD Development-Related Postgraduate Courses", to: `/opportunities/${daad._id}` }]);
  assert.deepEqual(res.body.sources, [{ label: "GLOBENTRA opportunity listings", to: "/opportunities" }]);

  // What Claude was given: the published, still-open listing only.
  const [first, second] = calls;
  assert.equal(first.model, "claude-opus-5-5");
  assert.equal(first.fallbacks, "default");
  assert.deepEqual(first.betas, ["server-side-fallback-2026-07-01"]);
  assert.deepEqual(first.tools.map((t) => t.name), ["search_opportunities", "get_opportunity", "get_my_applications", "get_my_saved_opportunities", "search_service_options", "get_my_enquiries", "search_faqs"]);
  assert.match(first.system, /must come ONLY from the search_opportunities and get_opportunity tools/);
  assert.equal(first.temperature, undefined);
  const results = toolResultsOf(second);
  assert.equal(results.length, 1);
  assert.equal(results[0].tool_use_id, "tu_1");
  assert.match(results[0].content, /DAAD Development-Related/);
  assert.doesNotMatch(results[0].content, /Secret Draft|Expired Germany|Japan MEXT/);
  // The assistant's own turn (thinking included) is sent back unchanged.
  assert.deepEqual(second.messages.at(-2), { role: "assistant", content: lookUp.content });
});

test("Claude can open one listing, but never a draft, and bad tool input is refused", async () => {
  const draft = await makeOpportunity("Hidden Draft", { status: "draft", eligibility: "secret rules" });
  script = [
    toolCall("get_opportunity", { id: String(draft._id) }, "a"),
    toolCall("search_opportunities", { type: "spaceship" }, "b"),
    answer("I could not find that listing on GLOBENTRA."),
  ];
  const res = await ask("Tell me about the hidden draft");
  assert.equal(res.status, 200);
  const [, second, third] = calls;
  assert.equal(toolResultsOf(second)[0].is_error, true);
  assert.doesNotMatch(toolResultsOf(second)[0].content, /secret rules|Hidden Draft/);
  assert.equal(toolResultsOf(third)[0].is_error, true);
  assert.deepEqual(res.body.links, []);
});

test("FAQs come only from published entries", async () => {
  await Guidance.create({ kind: "faq", title: "Do I need a GRE score?", body: "Most European master's programmes do not ask for the GRE.", isPublished: true });
  await Guidance.create({ kind: "faq", title: "GRE internal note", body: "Unpublished GRE draft.", isPublished: false });
  script = [toolCall("search_faqs", { query: "GRE score" }), answer("Most European programmes do not ask for the GRE.")];
  const res = await ask("Do I need the GRE?");
  assert.equal(res.status, 200);
  const results = toolResultsOf(calls[1])[0].content;
  assert.match(results, /Do I need a GRE score/);
  assert.doesNotMatch(results, /internal note|Unpublished/);
  assert.deepEqual(res.body.sources, [{ label: "Do I need a GRE score?", to: "/guidance" }]);
});

test("if Claude is unavailable, the built-in guide answers and says so", async () => {
  await makeOpportunity("Chevening Scholarship", { country: "United Kingdom" });
  script = [Object.assign(new Error("Connection error."), { status: undefined })];
  const res = await ask("scholarships in the UK");
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, "mock");
  assert.equal(res.body.fallback, true);
  assert.match(res.body.reply, /Chevening/);
  assert.equal(JSON.stringify(res.body).includes("sk-ant-test-secret"), false);
});

test("a declined request gets a polite answer, and a question never loops forever", async () => {
  script = [{ stop_reason: "refusal", stop_details: { type: "refusal", category: null }, content: [] }];
  const declined = await ask("something not allowed");
  assert.equal(declined.status, 200);
  assert.match(declined.body.reply, /can't help with that/);

  // Claude keeps asking for tools: after 5 calls GLOBENTRA stops and the built-in guide answers.
  calls.length = 0;
  script = Array.from({ length: 10 }, (_, i) => toolCall("search_faqs", { query: "loop" }, `t${i}`));
  const looped = await ask("loop please");
  assert.equal(looped.status, 200);
  assert.equal(calls.length, 5);
  assert.equal(looped.body.fallback, true);
});

test("the status says a real AI answers, and the server needs the key to start", async () => {
  const status = await request(app).get("/api/assistant/status");
  assert.deepEqual(status.body, { mode: "claude", demo: false, live: true, provider: "claude", model: "claude-opus-5-5", busy: false, available: true });

  const base = { MONGODB_URI: "mongodb://x", JWT_SECRET: "s", JWT_EXPIRES_IN: "1h", CLIENT_URL: "http://x", NODE_ENV: "development", EMAIL_PROVIDER: "mock" };
  const withEnv = (vars, fn) => {
    const keep = { ...process.env };
    Object.assign(process.env, base, vars);
    try { return fn(); } finally { for (const k of Object.keys(process.env)) if (!(k in keep)) delete process.env[k]; Object.assign(process.env, keep); }
  };
  assert.throws(() => withEnv({ AI_PROVIDER: "claude", ANTHROPIC_API_KEY: "" }, validateEnv), /AI_PROVIDER=claude needs: ANTHROPIC_API_KEY/);
  assert.throws(() => withEnv({ AI_PROVIDER: "gpt" }, validateEnv), /AI_PROVIDER must be "mock", "gemini", "claude" or "openai"/);
  assert.throws(() => withEnv({ AI_EFFORT: "max" }, validateEnv), /AI_EFFORT must be/);
  assert.doesNotThrow(() => withEnv({}, validateEnv));
});
