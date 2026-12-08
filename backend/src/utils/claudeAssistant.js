import Anthropic from "@anthropic-ai/sdk";
import { DECLINED_ANSWER, GUIDE_INSTRUCTIONS, GUIDE_TOOLS, MAX_ROUNDS, finishAnswer, newSeen, runTool, studentNote } from "./aiGuideCore.js";

// ============================================================================
// The real AI guide: Claude (Anthropic), used when AI_PROVIDER=claude (Module 33).
//
// Claude answers in plain language, and for FACTS about opportunities it must use GLOBENTRA's
// own published data, which it reads through three read-only "tools" (shared, in aiGuideCore.js)
// (search opportunities, open one opportunity, search the FAQs). It never sees drafts,
// archived items, users, orders or files. The API key stays on the server
// (ANTHROPIC_API_KEY) and is never logged or sent to the browser.
// ============================================================================

export const CLAUDE_EFFORTS = ["low", "medium", "high"];
export const claudeModel = () => process.env.AI_MODEL || "claude-opus-5-5";
const claudeEffort = () => (CLAUDE_EFFORTS.includes(process.env.AI_EFFORT) ? process.env.AI_EFFORT : "medium");

// The shared tools, in Anthropic's format.
const TOOLS = GUIDE_TOOLS.map(({ name, description, parameters }) => ({ name, description, input_schema: parameters }));

// One call to Claude. Kept in an object so tests can replace it (they never contact Anthropic).
let client = null;
export const anthropicApi = {
  create(params) {
    client ??= new Anthropic({ maxRetries: 1, timeout: 60_000 });
    return client.beta.messages.create(params);
  },
};

const textOf = (content) => content.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();

// messages: [{ role: "user"|"assistant", content: "..." }], newest last (already validated).
// profile: a one-line description of the student's study profile, or "".
// Returns { reply, links, suggestions, sources } like the demo guide, or throws if Claude is unavailable.
// userId: the signed-in student (from the login session); their own-data tools use only this id.
// language: "en" or "bn", the language the student reads the site in.
export async function claudeReply(messages, { profile = "", userId = null, language = "en" } = {}) {
  const conversation = messages.map((m) => ({ role: m.role, content: m.content }));
  // The student's study profile (feature 1), as an operator note after their question: it tailors
  // suggestions without changing the cached instructions above.
  const note = studentNote({ profile, language });
  if (note) conversation.push({ role: "system", content: note });
  const seen = newSeen();
  let response;

  for (let round = 1; round <= MAX_ROUNDS; round += 1) {
    response = await anthropicApi.create({
      model: claudeModel(),
      max_tokens: 4000,
      // If Claude's safety checks decline a turn, Anthropic retries it on a fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: claudeEffort() },
      cache_control: { type: "ephemeral" },
      system: GUIDE_INSTRUCTIONS,
      tools: TOOLS,
      messages: conversation,
    });

    if (response.stop_reason === "refusal") return DECLINED_ANSWER;
    conversation.push({ role: "assistant", content: response.content }); // every block, thinking included
    if (response.stop_reason === "pause_turn") continue;
    if (response.stop_reason !== "tool_use") break;

    const results = [];
    for (const block of response.content.filter((b) => b.type === "tool_use")) {
      const [content, isError] = await runTool(block.name, block.input, seen, { userId });
      results.push({ type: "tool_result", tool_use_id: block.id, content, ...(isError ? { is_error: true } : {}) });
    }
    conversation.push({ role: "user", content: results }); // all results in ONE message
  }

  const reply = textOf(response.content);
  if (!reply) throw new Error(`Claude returned no answer (stop reason: ${response.stop_reason})`);

  return finishAnswer(reply, seen, { cutShort: response.stop_reason === "max_tokens" });
}

// One call with no tools, for the first-pass document feedback (utils/documentFeedback.js).
// Returns the text, or null when Claude declines. Throws if Claude is unavailable.
export async function claudeSingleReply({ system, prompt }) {
  const response = await anthropicApi.create({
    model: claudeModel(),
    max_tokens: 3000,
    output_config: { effort: claudeEffort() },
    system,
    messages: [{ role: "user", content: prompt }],
  });
  if (response.stop_reason === "refusal") return null;
  const reply = textOf(response.content);
  if (!reply) throw new Error(`Claude returned no answer (stop reason: ${response.stop_reason})`);
  return reply;
}
