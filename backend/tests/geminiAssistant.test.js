// The live AI guide with Google Gemini (AI_PROVIDER=gemini). Gemini itself is FAKED here (no
// network, no Google account): each test scripts Gemini's replies, while the REAL tools run against
// the test database. Covers the free-tier quota (429) pause and the fallback to the demo guide.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Opportunity, geminiApi, resetGeminiPause, validateEnv, describeModes, realGenerate;
let user, calls, script;
const DAY = 24 * 60 * 60 * 1000;

before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ geminiApi, resetGeminiPause } = await import("../src/utils/geminiAssistant.js"));
  ({ validateEnv, describeModes } = await import("../src/config/env.js"));
  realGenerate = geminiApi.generate;
});
after(async () => {
  geminiApi.generate = realGenerate;
  await stopTestApp();
});
beforeEach(async () => {
  await clearDatabase();
  resetGeminiPause();
  user = await createUser();
  process.env.AI_PROVIDER = "gemini";
  process.env.GEMINI_API_KEY = "AIza-test-secret-key";
  calls = [];
  script = [];
  geminiApi.generate = async (params) => {
    calls.push(structuredClone({ ...params, config: { ...params.config, abortSignal: undefined } }));
    const next = script.shift();
    if (!next) throw new Error("no scripted reply left");
    if (next instanceof Error) throw next;
    return next;
  };
});
afterEach(() => {
  delete process.env.AI_PROVIDER;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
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
// What Gemini's SDK returns: functionCalls / text getters, and the candidate's content.
const lookUp = (name, args, id = "call-1") => ({
  functionCalls: [{ id, name, args }],
  text: undefined,
  candidates: [{ finishReason: "STOP", content: { role: "model", parts: [{ functionCall: { id, name, args }, thoughtSignature: "sig" }] } }],
});
const answer = (text, finishReason = "STOP") => ({ functionCalls: undefined, text, candidates: [{ finishReason, content: { role: "model", parts: [{ text }] } }] });
const quotaError = (retry = "37s") => Object.assign(new Error(`{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","details":[{"retryDelay":"${retry}"}]}}`), { status: 429 });

test("Gemini looks up REAL published listings with the shared tools, and the answer links to them", async () => {
  const daad = await makeOpportunity("DAAD EPOS Scholarship");
  await makeOpportunity("Secret Draft", { status: "draft" });
  const call = lookUp("search_opportunities", { country: "germany", funding: "fully-funded" });
  script = [call, answer("GLOBENTRA lists the DAAD EPOS Scholarship. Confirm it on the official page.")];
  const res = await ask("Fully funded master's in Germany?", [{ role: "assistant", content: "Hi! Ask me anything." }]);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.mode, "gemini");
  assert.deepEqual(res.body.links, [{ label: "DAAD EPOS Scholarship", to: `/opportunities/${daad._id}` }]);

  const [first, second] = calls;
  assert.equal(first.model, "gemini-3.5-flash-lite");
  assert.match(first.config.systemInstruction, /must come ONLY from the search_opportunities and get_opportunity tools/);
  assert.deepEqual(first.config.tools[0].functionDeclarations.map((d) => d.name), ["search_opportunities", "get_opportunity", "get_my_applications", "get_my_saved_opportunities", "search_service_options", "get_my_enquiries", "search_faqs"]);
  assert.equal(first.config.tools[0].functionDeclarations[0].parametersJsonSchema.type, "object");
  assert.deepEqual(first.contents.map((c) => c.role), ["model", "user"]); // the demo greeting became a "model" turn
  // The model's turn goes back unchanged (signature included), then the tool result.
  assert.deepEqual(second.contents.at(-2), call.candidates[0].content);
  const result = second.contents.at(-1);
  assert.equal(result.role, "user");
  assert.equal(result.parts[0].functionResponse.name, "search_opportunities");
  assert.equal(result.parts[0].functionResponse.id, "call-1");
  const sent = JSON.stringify(result.parts[0].functionResponse.response);
  assert.match(sent, /DAAD EPOS Scholarship/);
  assert.doesNotMatch(sent, /Secret Draft/);
  assert.equal(JSON.stringify(res.body).includes("AIza-test-secret-key"), false);
});

test("drafts stay invisible, and bad tool input is refused", async () => {
  const draft = await makeOpportunity("Hidden Draft", { status: "draft", eligibility: "secret rules" });
  script = [lookUp("get_opportunity", { id: String(draft._id) }, "a"), lookUp("search_opportunities", { type: "spaceship" }, "b"), answer("I could not find it.")];
  const res = await ask("Tell me about the hidden draft");
  assert.equal(res.status, 200);
  const first = calls[1].contents.at(-1).parts[0].functionResponse.response;
  assert.ok(first.error);
  assert.doesNotMatch(JSON.stringify(first), /secret rules|Hidden Draft/);
  assert.ok(calls[2].contents.at(-1).parts[0].functionResponse.response.error);
});

test("the study profile is added to Gemini's instructions", async () => {
  await request(app).put("/api/account/study-profile").set("Authorization", user.auth)
    .send({ degree: "master", fields: ["Computer Science"], countries: [], ieltsScore: 6.5, funding: "" });
  script = [answer("Here are some ideas.")];
  await ask("Any ideas?");
  assert.match(calls[0].config.systemInstruction, /study profile from their settings: target degree: master; fields: Computer Science; English: IELTS 6.5/);
});

test("free limit reached (429): the demo guide answers, Gemini pauses, and the page can say it is busy", async () => {
  await makeOpportunity("Chevening Scholarship", { country: "United Kingdom" });
  script = [quotaError("37s")];
  const res = await ask("scholarships in the UK");
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, "mock");
  assert.equal(res.body.fallback, true);
  assert.equal(res.body.fallbackReason, "quota");
  assert.match(res.body.reply, /Chevening/);

  const status = await request(app).get("/api/assistant/status");
  assert.equal(status.body.busy, true);
  assert.equal(status.body.live, true);

  // While paused, Gemini is not called at all (no wasted requests, fast answers).
  const again = await ask("scholarships in the UK");
  assert.equal(again.body.fallbackReason, "quota");
  assert.equal(calls.length, 1);

  // After the pause, Gemini is used again.
  resetGeminiPause();
  script = [answer("Back online.")];
  const later = await ask("hello");
  assert.equal(later.body.mode, "gemini");
  assert.equal((await request(app).get("/api/assistant/status")).body.busy, false);
});

test("a wrong key, a timeout or an empty answer: the demo guide answers, marked as such", async () => {
  script = [Object.assign(new Error("API key not valid"), { status: 400 })];
  const wrongKey = await ask("hello");
  assert.equal(wrongKey.body.fallback, true);
  assert.equal(wrongKey.body.fallbackReason, "error");
  assert.equal((await request(app).get("/api/assistant/status")).body.busy, false); // not a quota problem

  script = [Object.assign(new Error("This operation was aborted"), { name: "AbortError" })];
  assert.equal((await ask("hello")).body.fallbackReason, "error");

  script = [answer("")];
  assert.equal((await ask("hello")).body.fallback, true);
});

test("blocked answers get a polite reply, and a question never loops forever", async () => {
  script = [{ promptFeedback: { blockReason: "SAFETY" }, candidates: [] }];
  const blocked = await ask("something not allowed");
  assert.match(blocked.body.reply, /can't help with that/);

  calls.length = 0;
  script = Array.from({ length: 10 }, (_, i) => lookUp("search_faqs", { query: "loop" }, `t${i}`));
  const looped = await ask("loop please");
  assert.equal(calls.length, 5);
  assert.equal(looped.body.fallback, true);
});

test("status: Live with Gemini and its model; the server needs the key to start", async () => {
  process.env.GEMINI_MODEL = "gemini-3.8-flash";
  const status = await request(app).get("/api/assistant/status");
  assert.deepEqual(status.body, { mode: "gemini", demo: false, live: true, provider: "gemini", model: "gemini-3.8-flash", busy: false, available: true });

  const base = { MONGODB_URI: "mongodb://x", JWT_SECRET: "s", JWT_EXPIRES_IN: "1h", CLIENT_URL: "http://x", NODE_ENV: "development", EMAIL_PROVIDER: "mock" };
  const withEnv = (vars, fn) => {
    const keep = { ...process.env };
    Object.assign(process.env, base, vars);
    try { return fn(); } finally { for (const k of Object.keys(process.env)) if (!(k in keep)) delete process.env[k]; Object.assign(process.env, keep); }
  };
  assert.throws(() => withEnv({ AI_PROVIDER: "gemini", GEMINI_API_KEY: "" }, validateEnv), /AI_PROVIDER=gemini needs: GEMINI_API_KEY/);
  assert.throws(() => withEnv({ GEMINI_MODEL: "gpt-5" }, validateEnv), /GEMINI_MODEL must be a Gemini model id/);
  assert.doesNotThrow(() => withEnv({}, validateEnv));
  assert.match(withEnv({}, describeModes)[0], /AI guide: gemini \(gemini-3.8-flash\)/);
});

test("with no AI configured, Demo stays the default", async () => {
  delete process.env.AI_PROVIDER;
  const status = await request(app).get("/api/assistant/status");
  assert.equal(status.body.demo, true);
  assert.equal(status.body.live, false);
  const res = await ask("hello");
  assert.equal(res.body.mode, "mock");
  assert.equal(calls.length, 0);
});
