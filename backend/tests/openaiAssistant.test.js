// ChatGPT (OpenAI) as the AI guide, Gemini as its free backup, and Admin -> AI assistant.
// OpenAI and Gemini are FAKED here (no network, no accounts): each test scripts their replies,
// while the REAL tools run against the test database.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Opportunity, AuditLog, openaiApi, resetOpenaiPause, geminiApi, resetGeminiPause, resetAiChoice, validateEnv;
let realCreate, realGenerate;
let user, admin, calls, script, geminiCalls, geminiScript;
const DAY = 24 * 60 * 60 * 1000;
const KEYS = ["AI_PROVIDER", "OPENAI_API_KEY", "OPENAI_MODEL", "GEMINI_API_KEY", "ANTHROPIC_API_KEY"];

before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  ({ openaiApi, resetOpenaiPause } = await import("../src/utils/openaiAssistant.js"));
  ({ geminiApi, resetGeminiPause } = await import("../src/utils/geminiAssistant.js"));
  ({ resetAiChoice } = await import("../src/utils/aiSettings.js"));
  ({ validateEnv } = await import("../src/config/env.js"));
  realCreate = openaiApi.create;
  realGenerate = geminiApi.generate;
});
after(async () => {
  openaiApi.create = realCreate;
  geminiApi.generate = realGenerate;
  await stopTestApp();
});
beforeEach(async () => {
  await clearDatabase();
  resetAiChoice();
  resetOpenaiPause();
  resetGeminiPause();
  user = await createUser();
  admin = await createUser({ role: "admin" });
  process.env.AI_PROVIDER = "openai";
  process.env.OPENAI_API_KEY = "sk-test-secret-openai-key";
  calls = [];
  script = [];
  geminiCalls = [];
  geminiScript = [];
  openaiApi.create = async (body) => {
    calls.push(structuredClone(body));
    const next = script.shift();
    if (!next) throw new Error("no scripted reply left");
    if (next instanceof Error) throw next;
    return next;
  };
  geminiApi.generate = async (params) => {
    geminiCalls.push(params.model);
    const next = geminiScript.shift();
    if (!next) throw new Error("no scripted Gemini reply left");
    return next;
  };
});
afterEach(() => {
  for (const key of KEYS) delete process.env[key];
});

const makeOpportunity = (title, overrides = {}) =>
  Opportunity.create({
    title, type: "scholarship", country: "Germany", status: "published", fundingType: "fully-funded",
    degreeLevels: ["master"], description: "A long enough description for testing.",
    officialLink: "https://example.com", deadline: new Date(Date.now() + 30 * DAY), ...overrides,
  });
const ask = (content, who = user) =>
  request(app).post("/api/assistant/chat").set("Authorization", who.auth).send({ messages: [{ role: "user", content }] });
// What OpenAI's Chat Completions API returns.
const answer = (content, finish = "stop") => ({ choices: [{ finish_reason: finish, message: { role: "assistant", content } }] });
const lookUp = (name, args, id = "call_1") => ({
  choices: [{ finish_reason: "tool_calls", message: { role: "assistant", content: null, tool_calls: [{ id, type: "function", function: { name, arguments: JSON.stringify(args) } }] } }],
});
const apiError = (status, code = "") => Object.assign(new Error("OpenAI said no"), { status, code });
const geminiAnswer = (text) => ({ functionCalls: undefined, text, candidates: [{ finishReason: "STOP", content: { role: "model", parts: [{ text }] } }] });

test("ChatGPT looks up REAL published listings with the shared tools, and the answer links to them", async () => {
  const daad = await makeOpportunity("DAAD EPOS Scholarship");
  await makeOpportunity("Secret Draft", { status: "draft" });
  script = [lookUp("search_opportunities", { country: "germany" }), answer("GLOBENTRA lists the DAAD EPOS Scholarship.")];
  const res = await ask("Fully funded master's in Germany?");
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.mode, "openai");
  assert.deepEqual(res.body.links, [{ label: "DAAD EPOS Scholarship", to: `/opportunities/${daad._id}` }]);

  const [first, second] = calls;
  assert.equal(first.model, "gpt-5.4-mini");
  assert.equal(first.messages[0].role, "developer");
  assert.match(first.messages[0].content, /must come ONLY from the search_opportunities and get_opportunity tools/);
  assert.deepEqual(first.tools.map((t) => t.function.name), ["search_opportunities", "get_opportunity", "get_my_applications", "get_my_saved_opportunities", "search_service_options", "get_my_enquiries", "search_faqs"]);
  // The model's turn goes back, then the tool result linked by its id.
  assert.equal(second.messages.at(-2).tool_calls[0].id, "call_1");
  const result = second.messages.at(-1);
  assert.equal(result.role, "tool");
  assert.equal(result.tool_call_id, "call_1");
  assert.match(result.content, /DAAD EPOS Scholarship/);
  assert.doesNotMatch(result.content, /Secret Draft/);
  assert.equal(JSON.stringify(res.body).includes("sk-test-secret"), false);
});

test("when ChatGPT fails, Gemini (free) answers; with no Gemini key, the demo guide answers", async () => {
  process.env.GEMINI_API_KEY = "AIza-test";
  script = [apiError(500)];
  geminiScript = [geminiAnswer("Gemini here.")];
  let res = await ask("Hello?");
  assert.equal(res.status, 200);
  assert.equal(res.body.mode, "gemini");
  assert.equal(res.body.backupFor, "openai");
  assert.equal(res.body.reply, "Gemini here.");

  delete process.env.GEMINI_API_KEY;
  script = [apiError(401, "invalid_api_key")];
  res = await ask("Hello again?");
  assert.equal(res.body.mode, "mock");
  assert.equal(res.body.fallback, true);
  assert.equal(res.body.fallbackReason, "error");
});

test("no credit left (429) pauses ChatGPT: no more calls, the status says busy", async () => {
  script = [apiError(429, "insufficient_quota")];
  let res = await ask("Hi");
  assert.equal(res.body.fallbackReason, "quota");
  res = await ask("Hi again");
  assert.equal(res.body.fallback, true);
  assert.equal(calls.length, 1); // paused: OpenAI was not called again
  const status = await request(app).get("/api/assistant/status");
  assert.equal(status.body.provider, "openai");
  assert.equal(status.body.model, "gpt-5.4-mini");
  assert.equal(status.body.busy, true);
});

test("document and interview feedback use ChatGPT too", async () => {
  script = [answer("Strong opening.")];
  const draft = "I want to study computer science in Germany because ".repeat(4);
  const res = await request(app).post("/api/assistant/feedback").set("Authorization", user.auth).send({ kind: "sop", text: draft });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.mode, "openai");
  assert.match(res.body.reply, /Strong opening/);
  assert.equal(calls[0].tools, undefined);
});

test("admin chooses the AI in the panel; keys are shown only as yes/no; students need admin rights", async () => {
  process.env.AI_PROVIDER = "mock";
  process.env.GEMINI_API_KEY = "AIza-test";
  let res = await request(app).get("/api/admin/ai").set("Authorization", admin.auth);
  assert.equal(res.status, 200);
  assert.equal(res.body.provider, "mock");
  assert.deepEqual(res.body.keys, { gemini: true, claude: false, openai: true });
  assert.equal(JSON.stringify(res.body).includes("sk-test-secret"), false);
  assert.equal(JSON.stringify(res.body).includes("AIza-test"), false);

  // No key on the server: refused.
  res = await request(app).put("/api/admin/ai").set("Authorization", admin.auth).send({ provider: "claude" });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /no API key/);

  res = await request(app).put("/api/admin/ai").set("Authorization", admin.auth).send({ provider: "openai" });
  assert.equal(res.status, 200);
  assert.equal(res.body.provider, "openai");
  assert.equal(res.body.backup, "gemini");
  assert.equal(await AuditLog.countDocuments({ action: "ai.provider" }), 1);

  // Students now get ChatGPT, although AI_PROVIDER says mock.
  script = [answer("ChatGPT here.")];
  res = await ask("Hello?");
  assert.equal(res.body.mode, "openai");
  assert.equal((await request(app).get("/api/assistant/status")).body.provider, "openai");

  // If the key disappears, the server setting is used again.
  delete process.env.OPENAI_API_KEY;
  res = await request(app).get("/api/admin/ai").set("Authorization", admin.auth);
  assert.equal(res.body.provider, "mock");
  assert.equal(res.body.choiceIgnored, true);

  res = await request(app).put("/api/admin/ai").set("Authorization", admin.auth).send({ provider: "default" });
  assert.equal(res.body.chosen, null);

  assert.equal((await request(app).get("/api/admin/ai").set("Authorization", user.auth)).status, 403);
  assert.equal((await request(app).put("/api/admin/ai").set("Authorization", user.auth).send({ provider: "mock" })).status, 403);
  assert.equal((await request(app).post("/api/admin/ai/test").set("Authorization", user.auth).send({ messages: [{ role: "user", content: "hi" }] })).status, 403);
});

test("the admin test chat can try any AI with a key, without switching (and with no backup)", async () => {
  process.env.AI_PROVIDER = "mock";
  process.env.GEMINI_API_KEY = "AIza-test";
  const send = (body) => request(app).post("/api/admin/ai/test").set("Authorization", admin.auth).send(body);

  script = [answer("ChatGPT preview.")];
  let res = await send({ provider: "openai", messages: [{ role: "user", content: "Scholarships in Germany?" }] });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.mode, "openai");
  assert.equal(res.body.reply, "ChatGPT preview.");

  // A failing test shows the failure (demo answer), not the Gemini backup.
  script = [apiError(500)];
  res = await send({ provider: "openai", messages: [{ role: "user", content: "Again?" }] });
  assert.equal(res.body.mode, "mock");
  assert.equal(res.body.fallback, true);
  assert.equal(geminiCalls.length, 0);

  res = await send({ messages: [{ role: "user", content: "What is GLOBENTRA?" }] }); // current = demo
  assert.equal(res.body.mode, "mock");
  assert.equal(res.body.fallback, undefined);

  res = await send({ provider: "claude", messages: [{ role: "user", content: "Hi" }] });
  assert.equal(res.status, 400);
});

test("server settings: AI_PROVIDER=openai needs OPENAI_API_KEY; OPENAI_MODEL is checked", () => {
  const base = { MONGODB_URI: "mongodb://x", JWT_SECRET: "s", JWT_EXPIRES_IN: "1h", CLIENT_URL: "http://x", NODE_ENV: "development", EMAIL_PROVIDER: "mock" };
  const withEnv = (vars, fn) => {
    const keep = { ...process.env };
    Object.assign(process.env, base, vars);
    try { return fn(); } finally { for (const k of Object.keys(process.env)) if (!(k in keep)) delete process.env[k]; Object.assign(process.env, keep); }
  };
  assert.throws(() => withEnv({ AI_PROVIDER: "openai", OPENAI_API_KEY: "" }, validateEnv), /AI_PROVIDER=openai needs: OPENAI_API_KEY/);
  assert.throws(() => withEnv({ AI_PROVIDER: "openai", OPENAI_API_KEY: "x", OPENAI_MODEL: "gpt 5; rm" }, validateEnv), /OPENAI_MODEL must be/);
  assert.doesNotThrow(() => withEnv({ AI_PROVIDER: "openai", OPENAI_API_KEY: "x" }, validateEnv));
});
