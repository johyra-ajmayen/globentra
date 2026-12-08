import { GoogleGenAI } from "@google/genai";
import { DECLINED_ANSWER, GUIDE_INSTRUCTIONS, GUIDE_TOOLS, MAX_ROUNDS, finishAnswer, newSeen, runTool, studentNote } from "./aiGuideCore.js";

// ============================================================================
// The live AI guide with Google Gemini, used when AI_PROVIDER=gemini (official SDK @google/genai).
//
// Same instructions and the same three read-only tools as the Claude guide (aiGuideCore.js), so
// facts about opportunities come only from GLOBENTRA's published data. The key (GEMINI_API_KEY)
// stays on the server and is never logged or sent to the browser.
//
// Free tier: Google limits requests per minute and per day (shown in Google AI Studio). When the
// limit is reached (HTTP 429), the guide PAUSES Gemini for a while instead of trying on every
// message, and the built-in demo guide answers, marked as such. The page shows "busy" meanwhile.
// ============================================================================

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"; // Stable, with a free tier (checked Dec 2026)
export const geminiModel = () => process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;

const TIMEOUT_MS = 20_000;
const DEFAULT_PAUSE_MS = 60_000;     // after a quota error without a suggested wait
const MAX_PAUSE_MS = 10 * 60_000;    // try again at least every 10 minutes

// One call to Gemini. Kept in an object so tests can replace it (they never contact Google).
let client = null;
export const geminiApi = {
  generate(params) {
    client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    return client.models.generateContent(params);
  },
};

// The shared tools, in Gemini's format (plain JSON Schema is accepted as parametersJsonSchema).
const DECLARATIONS = GUIDE_TOOLS.map(({ name, description, parameters }) => ({ name, description, parametersJsonSchema: parameters }));

// ---------- the pause after a quota error ----------
let pausedUntil = 0;
export const geminiBusy = (now = Date.now()) => now < pausedUntil;
export const resetGeminiPause = () => { pausedUntil = 0; }; // tests

// Google's 429 answer usually says how long to wait ("retryDelay": "37s").
function pauseFor(error) {
  const match = String(error?.message || "").match(/retryDelay"?\s*:\s*"?(\d+(?:\.\d+)?)s/);
  const ms = match ? Math.ceil(Number(match[1]) * 1000) : DEFAULT_PAUSE_MS;
  return Math.min(Math.max(ms, 5_000), MAX_PAUSE_MS);
}

// An error that says WHY the live AI could not answer: "quota" (free limit reached) or "error".
export class AiUnavailable extends Error {
  constructor(reason, cause) {
    super(reason === "quota" ? "Gemini free-tier limit reached" : `Gemini unavailable: ${cause?.message || "unknown error"}`);
    this.reason = reason;
    this.status = cause?.status;
  }
}

const BLOCKED = ["SAFETY", "PROHIBITED_CONTENT", "BLOCKLIST", "SPII", "RECITATION"];

// messages: [{ role: "user"|"assistant", content: "..." }], newest last (already validated).
// profile: a one-line description of the student's study profile, or "".
// Returns { reply, links, suggestions, sources }, or throws AiUnavailable.
// userId: the signed-in student (their own-data tools use only this id); language: "en" or "bn".
export async function geminiReply(messages, { profile = "", userId = null, language = "en" } = {}) {
  if (geminiBusy()) throw new AiUnavailable("quota");
  const contents = messages.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const note = studentNote({ profile, language });
  const systemInstruction = note ? `${GUIDE_INSTRUCTIONS}\n\n${note}` : GUIDE_INSTRUCTIONS;
  const seen = newSeen();
  let response;

  for (let round = 1; round <= MAX_ROUNDS; round += 1) {
    try {
      response = await geminiApi.generate({
        model: geminiModel(),
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: DECLARATIONS }],
          maxOutputTokens: 2048,
          abortSignal: AbortSignal.timeout(TIMEOUT_MS),
        },
      });
    } catch (error) {
      if (error?.status === 429) {
        pausedUntil = Date.now() + pauseFor(error);
        throw new AiUnavailable("quota", error);
      }
      throw new AiUnavailable("error", error);
    }

    if (response.promptFeedback?.blockReason) return DECLINED_ANSWER;
    const candidate = response.candidates?.[0];
    if (BLOCKED.includes(candidate?.finishReason)) return DECLINED_ANSWER;

    const calls = response.functionCalls || [];
    if (!calls.length) break;

    // The model's turn goes back unchanged (it can carry signatures Gemini needs), then all the
    // tool results together in one turn.
    contents.push(candidate.content);
    const parts = [];
    for (const call of calls) {
      const [content, isError] = await runTool(call.name, call.args, seen, { userId });
      let result;
      try { result = JSON.parse(content); } catch { result = content; }
      parts.push({ functionResponse: { ...(call.id ? { id: call.id } : {}), name: call.name, response: isError ? { error: result } : { result } } });
    }
    contents.push({ role: "user", parts });
  }

  const reply = (response.functionCalls?.length ? "" : response.text || "").trim();
  if (!reply) throw new AiUnavailable("error", new Error("no answer (too many look-ups or an empty reply)"));
  return finishAnswer(reply, seen, { cutShort: response.candidates?.[0]?.finishReason === "MAX_TOKENS" });
}

// One call with no tools, for the first-pass document feedback (utils/documentFeedback.js).
// Returns the text, or null when Gemini blocks it. Throws AiUnavailable if Gemini is unavailable.
export async function geminiSingleReply({ system, prompt }) {
  if (geminiBusy()) throw new AiUnavailable("quota");
  let response;
  try {
    response = await geminiApi.generate({
      model: geminiModel(),
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { systemInstruction: system, maxOutputTokens: 2048, abortSignal: AbortSignal.timeout(TIMEOUT_MS) },
    });
  } catch (error) {
    if (error?.status === 429) {
      pausedUntil = Date.now() + pauseFor(error);
      throw new AiUnavailable("quota", error);
    }
    throw new AiUnavailable("error", error);
  }
  if (response.promptFeedback?.blockReason || BLOCKED.includes(response.candidates?.[0]?.finishReason)) return null;
  const reply = (response.text || "").trim();
  if (!reply) throw new AiUnavailable("error", new Error("empty reply"));
  return reply;
}
