import mongoose from "mongoose";
import AiSetting, { AI_CHOICES } from "../models/aiSetting.js";

// ============================================================================
// Which AI answers: the admin's choice (Admin -> AI assistant, saved in the database), or else
// AI_PROVIDER from the server settings. A choice whose API key is missing is ignored, so the site
// never switches to an AI it cannot reach.
//
// The choice is kept in memory and re-read from the database at most every 30 seconds, so a
// change made in the admin panel applies within half a minute without restarting the server.
// ============================================================================

export { AI_CHOICES };
export const AI_LABELS = { mock: "Built-in guide", gemini: "Gemini", claude: "Claude", openai: "ChatGPT" };

// The environment variable holding each AI's key. Only WHETHER it is set is ever reported.
const KEY_NAMES = { gemini: "GEMINI_API_KEY", claude: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY" };
export const hasKey = (provider) => provider === "mock" || Boolean(String(process.env[KEY_NAMES[provider]] || "").trim());
export const keysFound = () => Object.fromEntries(Object.keys(KEY_NAMES).map((p) => [p, hasKey(p)]));

const REFRESH_MS = 30_000;
let chosen = null;
let loadedAt = 0;

// Reads the admin's choice from the database (unless it was read in the last 30 seconds).
export async function loadAiChoice({ force = false } = {}) {
  if (!force && Date.now() - loadedAt < REFRESH_MS) return;
  if (mongoose.connection.readyState !== 1) return; // no database yet: keep what we know
  try {
    const setting = await AiSetting.findOne({ key: "main" }).lean();
    chosen = setting?.provider || null;
    loadedAt = Date.now();
  } catch (error) {
    console.error("Could not read the AI setting:", error.message);
  }
}

export const setAiChoice = (provider) => { chosen = provider || null; loadedAt = Date.now(); };
export const resetAiChoice = () => { chosen = null; loadedAt = 0; }; // tests
export const adminAiChoice = () => chosen;

export const envProvider = () => process.env.AI_PROVIDER || "mock";
export const aiProvider = () => (chosen && hasKey(chosen) ? chosen : envProvider());

// The live AIs to try, in order: the chosen one, then Gemini (free) as the backup when its key is set.
export function liveChain(provider = aiProvider()) {
  if (!["gemini", "claude", "openai"].includes(provider)) return [];
  return provider !== "gemini" && hasKey("gemini") ? [provider, "gemini"] : [provider];
}
