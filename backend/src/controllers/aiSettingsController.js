import { z } from "zod";
import AiSetting from "../models/aiSetting.js";
import { assistantStatus, generateAssistantReply, providerModel } from "../utils/aiAssistant.js";
import { AI_CHOICES, AI_LABELS, adminAiChoice, aiProvider, envProvider, hasKey, keysFound, liveChain, loadAiChoice, setAiChoice } from "../utils/aiSettings.js";
import { LANGUAGES } from "../utils/messages.js";
import { audit } from "../utils/audit.js";
import { chatSchema } from "./assistantController.js";

// ============================================================================
// Admin -> AI assistant: which AI answers the students, which API keys the server has (yes/no
// only: a key itself is never read out or sent), and a test chat to try any AI before using it.
// ============================================================================

function settingsView() {
  const provider = aiProvider();
  const chosen = adminAiChoice();
  return {
    provider,                              // the AI in use now
    chosen,                                // the admin's choice (null = follow the server setting)
    serverDefault: envProvider(),          // AI_PROVIDER on the server
    choiceIgnored: Boolean(chosen && chosen !== provider), // chosen, but its key is missing
    backup: liveChain(provider)[1] || null, // the free backup when the chosen AI fails
    keys: keysFound(),                     // { gemini: true, claude: false, openai: true }
    choices: AI_CHOICES.map((id) => ({ id, label: AI_LABELS[id], ready: hasKey(id), model: providerModel(id) })),
    status: assistantStatus(),
  };
}

// GET /api/admin/ai
export const getAiSettings = async (req, res) => {
  await loadAiChoice({ force: true });
  res.json(settingsView());
};

const choiceSchema = z.object({
  provider: z.enum(["default", ...AI_CHOICES], { message: "Choose which AI should answer." }),
});

// PUT /api/admin/ai  { provider: "default" | "mock" | "gemini" | "claude" | "openai" }
export const updateAiSettings = async (req, res) => {
  const parsed = choiceSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
  const provider = parsed.data.provider === "default" ? null : parsed.data.provider;
  if (provider && !hasKey(provider)) {
    return res.status(400).json({ message: `${AI_LABELS[provider]} has no API key on the server yet. Add it in Render first.` });
  }
  try {
    await AiSetting.findOneAndUpdate(
      { key: "main" },
      { provider, updatedBy: req.user._id },
      { upsert: true, setDefaultsOnInsert: true }
    );
    setAiChoice(provider);
    await audit(req, {
      action: "ai.provider", targetType: "ai-settings", targetId: "main",
      summary: provider ? `Switched the AI guide to ${AI_LABELS[provider]}` : "Set the AI guide to follow the server setting",
      details: { provider: provider || "default" },
    });
    res.json(settingsView());
  } catch (error) {
    console.error("AI settings error:", error.message);
    res.status(500).json({ message: "The AI setting could not be saved. Please try again." });
  }
};

const testSchema = chatSchema.extend({
  // Which AI to try ("current" = the one students get now, with its backup).
  provider: z.enum(["current", ...AI_CHOICES]).default("current"),
  language: z.enum(LANGUAGES).default("en"),
});

// POST /api/admin/ai/test  { messages, provider, language } - the same answer a student would get.
export const testAiChat = async (req, res) => {
  const parsed = testSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
  const { messages, provider, language } = parsed.data;
  if (provider !== "current" && !hasKey(provider)) {
    return res.status(400).json({ message: `${AI_LABELS[provider]} has no API key on the server yet.` });
  }
  try {
    const answer = await generateAssistantReply(messages, req.user, { language, provider: provider === "current" ? null : provider });
    res.json(answer);
  } catch (error) {
    console.error("AI test chat error:", error.message);
    res.status(500).json({ message: "The test chat could not answer right now. Please try again." });
  }
};
