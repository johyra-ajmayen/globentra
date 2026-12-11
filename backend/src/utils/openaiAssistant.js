import { DECLINED_ANSWER, GUIDE_INSTRUCTIONS, GUIDE_TOOLS, MAX_ROUNDS, finishAnswer, newSeen, runTool, studentNote } from "./aiGuideCore.js";

// ============================================================================
// The live AI guide with ChatGPT (OpenAI), used when ChatGPT is the chosen AI (Admin -> AI assistant,
// or AI_PROVIDER=openai).
//
// Same instructions and the same read-only tools as the Claude and Gemini guides (aiGuideCore.js),
// so facts about opportunities come only from GLOBENTRA's published data. It calls OpenAI's Chat
// Completions API with plain fetch (no extra package). The key (OPENAI_API_KEY) stays on the server
// and is never logged or sent to the browser.
//
// ChatGPT is PAID per use. When OpenAI says "too many requests" or "no credit left" (HTTP 429), the
// guide pauses ChatGPT for a while instead of trying on every message; meanwhile Gemini (if its key
// is set) or the built-in demo guide answers, marked as such.
// ============================================================================

export const DEFAULT_OPENAI_MODEL = "gpt-5.4-mini"; // a low-cost model (checked Dec 2026); change with OPENAI_MODEL
export const openaiModel = () => process.env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL;

const API_URL = "https://api.openai.com/v1/chat/completions";
const TIMEOUT_MS = 30_000;
const RATE_PAUSE_MS = 60_000;        // "too many requests": try again in a minute
const NO_CREDIT_PAUSE_MS = 10 * 60_000; // "no credit left": try again every 10 minutes

// The error the guide throws when ChatGPT cannot answer. reason: "quota" or "error".
export class OpenAiUnavailable extends Error {
  constructor(reason, cause) {
    super(reason === "quota" ? "ChatGPT limit or credit reached" : `ChatGPT unavailable: ${cause?.message || "unknown error"}`);
    this.reason = reason;
    this.status = cause?.status;
  }
}

// One call to OpenAI. Kept in an object so tests can replace it (they never contact OpenAI).
// Throws an Error with .status and .code when OpenAI answers with an error.
export const openaiApi = {
  async create(body) {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      // Only OpenAI's short error message is kept (it never contains the key).
      const error = new Error(data?.error?.message || `OpenAI answered ${response.status}`);
      error.status = response.status;
      error.code = data?.error?.code || data?.error?.type || "";
      throw error;
    }
    return data;
  },
};

// The shared tools, in OpenAI's format.
const TOOLS = GUIDE_TOOLS.map(({ name, description, parameters }) => ({ type: "function", function: { name, description, parameters } }));

// ---------- the pause after a 429 ----------
let pausedUntil = 0;
export const openaiBusy = (now = Date.now()) => now < pausedUntil;
export const resetOpenaiPause = () => { pausedUntil = 0; }; // tests

async function call(body) {
  if (openaiBusy()) throw new OpenAiUnavailable("quota");
  try {
    return await openaiApi.create(body);
  } catch (error) {
    if (error?.status === 429) {
      pausedUntil = Date.now() + (error.code === "insufficient_quota" ? NO_CREDIT_PAUSE_MS : RATE_PAUSE_MS);
      throw new OpenAiUnavailable("quota", error);
    }
    throw new OpenAiUnavailable("error", error);
  }
}

// messages: [{ role: "user"|"assistant", content }], newest last (already validated).
// Returns { reply, links, suggestions, sources }, or throws OpenAiUnavailable.
// userId: the signed-in student (their own-data tools use only this id); language: "en" or "bn".
export async function openaiReply(messages, { profile = "", userId = null, language = "en" } = {}) {
  const note = studentNote({ profile, language });
  const conversation = [
    { role: "developer", content: note ? `${GUIDE_INSTRUCTIONS}\n\n${note}` : GUIDE_INSTRUCTIONS },
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];
  const seen = newSeen();
  let choice;

  for (let round = 1; round <= MAX_ROUNDS; round += 1) {
    const response = await call({ model: openaiModel(), messages: conversation, tools: TOOLS, max_completion_tokens: 4000 });
    choice = response.choices?.[0];
    const message = choice?.message || {};
    if (message.refusal || choice?.finish_reason === "content_filter") return DECLINED_ANSWER;

    const calls = message.tool_calls || [];
    if (!calls.length) break;

    // The model's turn goes back unchanged, then one "tool" message per look-up.
    conversation.push(message);
    for (const toolCall of calls) {
      let input = {};
      try { input = JSON.parse(toolCall.function?.arguments || "{}"); } catch { input = {}; }
      const [content] = await runTool(toolCall.function?.name, input, seen, { userId });
      conversation.push({ role: "tool", tool_call_id: toolCall.id, content });
    }
  }

  const reply = (choice?.message?.tool_calls?.length ? "" : choice?.message?.content || "").trim();
  if (!reply) throw new OpenAiUnavailable("error", new Error("no answer (too many look-ups or an empty reply)"));
  return finishAnswer(reply, seen, { cutShort: choice?.finish_reason === "length" });
}

// One call with no tools, for the document and interview feedback.
// Returns the text, or null when ChatGPT declines. Throws OpenAiUnavailable if ChatGPT is unavailable.
export async function openaiSingleReply({ system, prompt }) {
  const response = await call({
    model: openaiModel(),
    messages: [{ role: "developer", content: system }, { role: "user", content: prompt }],
    max_completion_tokens: 4000,
  });
  const choice = response.choices?.[0];
  if (choice?.message?.refusal || choice?.finish_reason === "content_filter") return null;
  const reply = (choice?.message?.content || "").trim();
  if (!reply) throw new OpenAiUnavailable("error", new Error("empty reply"));
  return reply;
}
